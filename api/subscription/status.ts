import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { getSubscriptionStatus } from '../../src/server/subscriptionService.js';
import { sendJson } from '../../src/server/apiUtils.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'GET') {
      res.setHeader?.('Allow', 'GET');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 60 status checks per minute per user
    const { enforceRateLimit } = await import('../../src/server/rateLimiter.js');
    if (enforceRateLimit(req, res, user.id, { limit: 60, windowMs: 60000, prefix: 'sub-status' })) {
      return;
    }

    const status = await getSubscriptionStatus(user.id);
    return sendJson(res, 200, status);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/status]:', error);
    return sendJson(res, 500, { error: 'Failed to retrieve subscription status' });
  }
}
