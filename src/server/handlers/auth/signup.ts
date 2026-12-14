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
const GENERIC_SIGNUP_MESSAGE =
  'If this email can be registered, we have sent a confirmation link. If you already have an account, please sign in instead.';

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
    if (await enforceRateLimit(req, res, clientIp, { limit: 15, windowMs: 60000, prefix: 'auth-signup-ip' })) {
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
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!fullName) {
      return sendJson(res, 400, { error: 'Please enter your full name.' });
    }
    if (!email || !EMAIL_REGEX.test(email) || email.length > 254) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }
    if (password.length < 10 || password.length > 128) {
      return sendJson(res, 400, { error: 'Password must be between 10 and 128 characters long.' });
    }

    if (await enforceRateLimit(req, res, email, { limit: 5, windowMs: 300000, prefix: 'auth-signup-email' })) {
      return;
    }

    const authClient = getServerAuthClient();
    const origin = resolveSafeOrigin(req);

    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        emailRedirectTo: `${origin}/activate`,
      },
    });

    if (error) {
      const msgLower = (error.message || '').toLowerCase();
      if (
        msgLower.includes('already registered') ||
        msgLower.includes('user already registered') ||
        msgLower.includes('email_exists')
      ) {
        // Anti-enumeration: identical response shape & message as unverified signup
        return sendJson(res, 200, {
          success: true,
          needsVerification: true,
          message: GENERIC_SIGNUP_MESSAGE,
        });
      }

      if (msgLower.includes('rate limit') || msgLower.includes('over_email_send_rate_limit')) {
        return sendJson(res, 429, {
          error: 'Too many verification requests. Please wait a few moments before trying again.',
          code: 'RATE_LIMIT_EXCEEDED',
        });
      }

      if (isNetworkFailure(error.message || '')) {
        return sendJson(res, 503, {
          error: 'Authentication server is temporarily unreachable. Please try again shortly.',
          code: 'AUTH_UNAVAILABLE',
        });
      }

      if (msgLower.includes('password') || msgLower.includes('weak')) {
        return sendJson(res, 400, {
          error: 'Please choose a stronger password (at least 10 characters).',
        });
      }

      return sendJson(res, 400, { error: 'Unable to complete signup. Please verify your details and try again.' });
    }

    // Empty identities array indicates an already-registered email under Supabase anti-enumeration mode
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return sendJson(res, 200, {
        success: true,
        needsVerification: true,
        message: GENERIC_SIGNUP_MESSAGE,
      });
    }

    if (data.session) {
      return sendJson(res, 200, {
        success: true,
        needsVerification: false,
        session: data.session,
        user: data.user,
      });
    }

    return sendJson(res, 200, {
      success: true,
      needsVerification: true,
      message: GENERIC_SIGNUP_MESSAGE,
    });
  } catch (err: any) {
    if (err instanceof PayloadTooLargeError || err instanceof InvalidJsonError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    console.error('[DealGuard Auth Error: /api/auth/signup]:', err?.message || err);
    return sendJson(res, 503, {
      error: 'Authentication service is temporarily unavailable. Please try again.',
      code: 'AUTH_UNAVAILABLE',
    });
  }
}
