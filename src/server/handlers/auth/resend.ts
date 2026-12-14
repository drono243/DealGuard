import {
  getServerAuthClient,
  isServerAuthClientConfigured,
} from '../../supabaseAdmin.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_RESEND_MESSAGE =
  'If an unconfirmed account exists for this email, a verification link has been sent.';

function resolveSafeOrigin(req: any): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const validConfigured =
    configured && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(configured) ? configured : '';

  const rawHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const rawProto = String(req?.headers?.['x-forwarded-proto'] || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';

  if (rawHost && /^[a-z0-9.-]+(:\d+)?$/.test(rawHost)) {
    const hostname = rawHost.split(':')[0];
    const configuredHost = validConfigured ? new URL(validConfigured).host.toLowerCase() : '';
    const vercelHosts = [
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ]
      .filter(Boolean)
      .map((h) => String(h).trim().toLowerCase());

    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
    const isAllowlistedHost =
      isLocalHost ||
      rawHost === configuredHost ||
      vercelHosts.includes(rawHost) ||
      hostname.endsWith('.vercel.app');

    if (isAllowlistedHost) {
      return `${isLocalHost ? 'http' : proto}://${rawHost}`;
    }
  }

  return validConfigured || 'https://dealguard-livid.vercel.app';
}

function isNetworkFailure(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('econnrefused') ||
    lower.includes('521')
  );
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 10, windowMs: 60000, prefix: 'auth-resend-ip' })) {
      return;
    }

    if (!isServerAuthClientConfigured()) {
      return sendJson(res, 503, {
        error:
          'Authentication server is not configured right now. Ensure SUPABASE_URL (or VITE_SUPABASE_URL) and VITE_SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are set in deployment settings.',
        code: 'AUTH_NOT_CONFIGURED',
      });
    }

    const body = await parseJsonBody(req, 64 * 1024);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }

    if (await enforceRateLimit(req, res, email, { limit: 4, windowMs: 300000, prefix: 'auth-resend-email' })) {
      return;
    }

    const authClient = getServerAuthClient();
    const origin = resolveSafeOrigin(req);

    const { error } = await authClient.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${origin}/activate`,
      },
    });

    if (error && isNetworkFailure(error.message || '')) {
      return sendJson(res, 503, {
        error: 'Authentication server is temporarily unreachable. Please try again shortly.',
        code: 'AUTH_UNAVAILABLE',
      });
    }

    if (
      error &&
      ((error.message || '').toLowerCase().includes('rate limit') ||
        (error.message || '').toLowerCase().includes('over_email_send_rate_limit'))
    ) {
      return sendJson(res, 429, {
        error: 'Too many verification requests. Please wait a few moments before trying again.',
        code: 'RATE_LIMIT_EXCEEDED',
      });
    }

    return sendJson(res, 200, {
      success: true,
      message: GENERIC_RESEND_MESSAGE,
    });
  } catch (err: any) {
    if (err instanceof PayloadTooLargeError || err instanceof InvalidJsonError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    console.error('[DealGuard Auth Error: /api/auth/resend]:', err?.message || err);
    return sendJson(res, 503, {
      error: 'Authentication service is temporarily unavailable. Please try again.',
      code: 'AUTH_UNAVAILABLE',
    });
  }
}
