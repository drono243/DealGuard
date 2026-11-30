import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { cancelSubscription, SubscriptionServiceError } from '../../src/server/subscriptionService.js';
import { sendJson } from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 25, windowMs: 60000, prefix: 'sub-cancel-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 15 cancellation calls per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 60000, prefix: 'sub-cancel' })) {
      return;
    }

    const result = await cancelSubscription(user.id);
    return sendJson(res, 200, result);
  } catch (error: any) {
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[DealGuard API Error: /api/subscription/cancel]:', error?.message || error);
    return sendJson(res, 503, { error: 'Unable to cancel subscription right now. Please try again.' });
  }
}
