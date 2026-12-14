import { authenticateRequest } from '../../supabaseAdmin.js';
import { activateCardlessTrial, SubscriptionServiceError } from '../../subscriptionService.js';
import { sendJson } from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 25, windowMs: 60000, prefix: 'sub-trial-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 15 trial requests per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 60000, prefix: 'sub-trial' })) {
      return;
    }

    const result = await activateCardlessTrial(user.id, user.email || '');
    return sendJson(res, 200, result);
  } catch (error: any) {
    if (error instanceof SubscriptionServiceError) {
      if (error.status >= 500) {
        console.error('[DealGuard Trial Error]:', {
          status: error.status,
          code: error.code,
          message: error.message,
        });
      }
      return sendJson(res, error.status, {
        error: 'Unable to activate free trial',
        details: error.message,
        code: error.code,
      });
    }
    console.error('[DealGuard API Error: /api/subscription/trial]:', error?.message || error);
    return sendJson(res, 503, {
      error: 'Unable to activate free trial',
      details: 'Unable to activate free trial right now. Please try again.',
    });
  }
}
