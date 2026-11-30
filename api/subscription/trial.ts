import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { activateCardlessTrial } from '../../src/server/subscriptionService.js';
import { sendJson } from '../../src/server/apiUtils.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 15 trial requests per minute per user
    const { enforceRateLimit } = await import('../../src/server/rateLimiter.js');
    if (enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 60000, prefix: 'sub-trial' })) {
      return;
    }

    const result = await activateCardlessTrial(user.id, user.email || '');
    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/trial]:', error);
    const rawMsg = typeof error?.message === 'string' ? error.message : '';
    const safeDetails = rawMsg.includes('already been used')
      ? rawMsg
      : 'Unable to activate free trial right now. Please try again.';
    return sendJson(res, 400, {
      error: 'Unable to activate free trial',
      details: safeDetails,
    });
  }
}
