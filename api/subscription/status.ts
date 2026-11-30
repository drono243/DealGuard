import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { getSubscriptionStatus, SubscriptionServiceError } from '../../src/server/subscriptionService.js';
import { sendJson } from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'GET') {
      res.setHeader?.('Allow', 'GET');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    // Pre-auth IP rate limit before Supabase JWT verification
    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 120, windowMs: 60000, prefix: 'sub-status-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Per-user rate limit: Max 60 status checks per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 60, windowMs: 60000, prefix: 'sub-status' })) {
      return;
    }

    const status = await getSubscriptionStatus(user.id);
    return sendJson(res, 200, status);
  } catch (error: any) {
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[DealGuard API Error: /api/subscription/status]:', error?.message || error);
    return sendJson(res, 503, { error: 'Unable to verify subscription status right now.' });
  }
}
