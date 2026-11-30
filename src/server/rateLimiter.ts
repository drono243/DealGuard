import { sendJson } from './apiUtils.js';
import { getSupabaseAdmin, isServerSupabaseConfigured } from './supabaseAdmin.js';

interface RateLimitRecord {
  timestamps: number[];
}

// In-memory sliding-window fallback store for local dev / tests
const MAX_RATE_LIMIT_KEYS = 10000;
const rateLimitStore = new Map<string, RateLimitRecord>();

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    record.timestamps = record.timestamps.filter((ts) => now - ts < 300000);
    if (record.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
}, 300000).unref?.();

export interface RateLimitOptions {
  limit: number; // Max allowed hits in the window
  windowMs: number; // Window size in milliseconds (e.g. 60,000 for 1 min)
  prefix?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export type SharedRateLimitCheckFn = (
  key: string,
  options: RateLimitOptions
) => Promise<RateLimitResult>;

let customRateLimitBackend: SharedRateLimitCheckFn | null = null;
let warnedRpcFallback = false;

export function setRateLimitBackendForTesting(fn: SharedRateLimitCheckFn | null): void {
  customRateLimitBackend = fn;
}

export function resetInMemoryRateLimitStoreForTesting(): void {
  rateLimitStore.clear();
}

/**
 * Extracts the client IP safely across Express (trust proxy) and Vercel Serverless.
 * Prefers platform-verified proxy headers / req.ip over client-spoofable leftmost X-Forwarded-For values.
 */
export function getClientIp(req: any): string {
  if (typeof req?.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  const vercelIp = req?.headers?.['x-vercel-forwarded-for'] ?? req?.headers?.['x-real-ip'];
  if (vercelIp) {
    const raw = Array.isArray(vercelIp) ? vercelIp[0] : vercelIp;
    const first = String(raw).split(',')[0]?.trim();
    if (first) return first;
  }
  const remoteAddr = req?.connection?.remoteAddress || req?.socket?.remoteAddress;
  if (typeof remoteAddr === 'string' && remoteAddr.trim()) {
    return remoteAddr.trim();
  }
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (forwarded) {
    const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    const ips = String(raw).split(',').map((ip) => ip.trim()).filter(Boolean);
    if (ips.length > 0) {
      return ips[ips.length - 1];
    }
  }
  return '127.0.0.1';
}

export function checkInMemoryRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const { limit, windowMs } = options;
  const now = Date.now();
  const windowStart = now - windowMs;

  let record = rateLimitStore.get(key);
  if (!record) {
    if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
      const oldestKey = rateLimitStore.keys().next().value;
      if (oldestKey !== undefined) {
        rateLimitStore.delete(oldestKey);
      }
    }
    record = { timestamps: [] };
    rateLimitStore.set(key, record);
  } else {
    rateLimitStore.delete(key);
    rateLimitStore.set(key, record);
  }

  record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0];
    const retryAfterMs = Math.max(1000, oldestTimestamp + windowMs - now);
    const retryAfterSec = Math.ceil(retryAfterMs / 1000);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, limit - record.timestamps.length),
    retryAfterSec: 0,
  };
}

async function checkUpstashRedisRateLimit(
  key: string,
  options: RateLimitOptions
): Promise<RateLimitResult | null> {
  const baseUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!baseUrl || !token) return null;

  const bucket = Math.floor(Date.now() / options.windowMs);
  const redisKey = `dg:rl:${key}:${bucket}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PEXPIRE', redisKey, String(options.windowMs), 'NX'],
        ['PTTL', redisKey],
      ]),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result);
    const pttl = Number(data?.[2]?.result);
    if (!Number.isFinite(count) || count <= 0) return null;

    if (count > options.limit) {
      const retryMs = Number.isFinite(pttl) && pttl > 0 ? pttl : options.windowMs;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil(retryMs / 1000)),
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, options.limit - count),
      retryAfterSec: 0,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function checkSupabaseRpcRateLimit(
  key: string,
  options: RateLimitOptions
): Promise<RateLimitResult | null> {
  if (!isServerSupabaseConfigured()) return null;

  try {
    const { data, error } = await getSupabaseAdmin().rpc('check_rate_limit', {
      p_key: key,
      p_limit: options.limit,
      p_window_ms: options.windowMs,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      if (error && !warnedRpcFallback) {
        warnedRpcFallback = true;
        console.warn('[DealGuard RateLimit] Supabase RPC fallback notice:', error.message);
      }
      return null;
    }

    const row = data[0] as { allowed?: boolean; remaining?: number; retry_after_sec?: number };
    return {
      allowed: Boolean(row.allowed),
      remaining: Math.max(0, Number(row.remaining ?? 0)),
      retryAfterSec: Math.max(0, Number(row.retry_after_sec ?? 0)),
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether the incoming request is within the allowed rate limit using
 * a shared serverless store (Upstash Redis REST or Supabase Postgres atomic RPC)
 * with bounded in-memory fallback for unconfigured local development.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions
): Promise<RateLimitResult> {
  if (customRateLimitBackend) {
    return customRateLimitBackend(key, options);
  }

  const redisResult = await checkUpstashRedisRateLimit(key, options);
  if (redisResult) return redisResult;

  const supabaseResult = await checkSupabaseRpcRateLimit(key, options);
  if (supabaseResult) return supabaseResult;

  return checkInMemoryRateLimit(key, options);
}

/**
 * Helper to enforce rate limiting inside API handlers.
 * If exceeded, sends HTTP 429 response and returns true.
 */
export async function enforceRateLimit(
  _req: any,
  res: any,
  identifier: string,
  options: RateLimitOptions
): Promise<boolean> {
  const compositeKey = `${options.prefix || 'rl'}:${identifier}`;
  const result = await checkRateLimit(compositeKey, options);

  if (!result.allowed) {
    try {
      res.setHeader?.('Retry-After', String(result.retryAfterSec));
      res.setHeader?.('X-RateLimit-Limit', String(options.limit));
      res.setHeader?.('X-RateLimit-Remaining', '0');
    } catch {}

    sendJson(res, 429, {
      error: 'Too many requests. Please slow down and try again shortly.',
      retryAfterSeconds: result.retryAfterSec,
      code: 'RATE_LIMIT_EXCEEDED',
    });
    return true;
  }

  try {
    res.setHeader?.('X-RateLimit-Limit', String(options.limit));
    res.setHeader?.('X-RateLimit-Remaining', String(result.remaining));
  } catch {}

  return false;
}
