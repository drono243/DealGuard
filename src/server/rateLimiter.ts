import { sendJson } from './apiUtils.js';

interface RateLimitRecord {
  timestamps: number[];
}

// In-memory sliding-window store with automatic garbage collection & bounded capacity
const MAX_RATE_LIMIT_KEYS = 10000;
const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up stale entries every 5 minutes to prevent memory leaks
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

/**
 * Extracts the client IP safely.
 * Prefers Express `req.ip` (resolved via trusted proxy settings) or socket address
 * rather than trusting client-spoofable leftmost X-Forwarded-For values directly.
 */
export function getClientIp(req: any): string {
  if (typeof req?.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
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

/**
 * Checks whether the incoming request is within the allowed rate limit.
 * Returns true if allowed, false if limit exceeded.
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions
): { allowed: boolean; remaining: number; retryAfterSec: number } {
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
    // Refresh insertion order for LRU behavior
    rateLimitStore.delete(key);
    rateLimitStore.set(key, record);
  }

  // Filter out timestamps outside the active sliding window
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
    remaining: limit - record.timestamps.length,
    retryAfterSec: 0,
  };
}

/**
 * Helper to enforce rate limiting inside API handlers.
 * If exceeded, sends HTTP 429 response and returns true.
 */
export function enforceRateLimit(
  req: any,
  res: any,
  identifier: string,
  options: RateLimitOptions
): boolean {
  const compositeKey = `${options.prefix || 'rl'}:${identifier}`;
  const result = checkRateLimit(compositeKey, options);

  if (!result.allowed) {
    try {
      res.setHeader?.('Retry-After', result.retryAfterSec);
      res.setHeader?.('X-RateLimit-Limit', options.limit);
      res.setHeader?.('X-RateLimit-Remaining', 0);
    } catch {}

    sendJson(res, 429, {
      error: 'Too many requests. Please slow down and try again shortly.',
      retryAfterSeconds: result.retryAfterSec,
      code: 'RATE_LIMIT_EXCEEDED',
    });
    return true; // was rate limited
  }

  try {
    res.setHeader?.('X-RateLimit-Limit', options.limit);
    res.setHeader?.('X-RateLimit-Remaining', result.remaining);
  } catch {}

  return false; // not rate limited
}
