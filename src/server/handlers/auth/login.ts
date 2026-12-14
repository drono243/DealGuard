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
    if (await enforceRateLimit(req, res, clientIp, { limit: 25, windowMs: 60000, prefix: 'auth-login-ip' })) {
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
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !EMAIL_REGEX.test(email) || email.length > 254 || !password || password.length > 128) {
      return sendJson(res, 400, { error: 'Please enter a valid email address and password.' });
    }

    if (await enforceRateLimit(req, res, email, { limit: 10, windowMs: 60000, prefix: 'auth-login-email' })) {
      return;
    }

    const authClient = getServerAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const msgLower = (error.message || '').toLowerCase();
      if (msgLower.includes('email not confirmed')) {
        return sendJson(res, 403, {
          error: 'Please verify your email address before signing in.',
          code: 'EMAIL_NOT_CONFIRMED',
        });
      }
      if (isNetworkFailure(error.message || '')) {
        return sendJson(res, 503, {
          error: 'Authentication server is temporarily unreachable. Please try again shortly.',
          code: 'AUTH_UNAVAILABLE',
        });
      }
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    if (!data?.session) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }

    return sendJson(res, 200, {
      session: data.session,
      user: data.user,
    });
  } catch (err: any) {
    if (err instanceof PayloadTooLargeError || err instanceof InvalidJsonError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    console.error('[DealGuard Auth Error: /api/auth/login]:', err?.message || err);
    return sendJson(res, 503, {
      error: 'Authentication service is temporarily unavailable. Please try again.',
      code: 'AUTH_UNAVAILABLE',
    });
  }
}
