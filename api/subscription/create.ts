import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import {
  startSubscriptionTrial,
  activateCardlessTrial,
  createPaidSubscription,
} from '../../src/server/subscriptionService.js';
import { sendJson, parseJsonBody } from '../../src/server/apiUtils.js';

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

    // Rate Limiting: Max 20 subscription creations per minute per user
    const { enforceRateLimit } = await import('../../src/server/rateLimiter.js');
    if (enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'sub-create' })) {
      return;
    }

    const body = await parseJsonBody(req);
    const action = body?.action || (body?.isTrial ? 'trial' : undefined);
    const billingCycle = body?.billingCycle === 'yearly' ? 'yearly' : 'monthly';

    if (action === 'trial') {
      const result = await activateCardlessTrial(user.id, user.email || '');
      return sendJson(res, 200, result);
    }

    if (action === 'paid') {
      const result = await createPaidSubscription(user.id, user.email || '', billingCycle);
      return sendJson(res, 200, result);
    }

    const result = await startSubscriptionTrial(user.id, user.email || '', billingCycle);
    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/create]:', error);
    const rawMsg = typeof error?.message === 'string' ? error.message : '';
    const isSafeUserError =
      rawMsg.includes('already been used') ||
      rawMsg.includes('Plan ID is missing') ||
      rawMsg.includes('RAZORPAY_') ||
      rawMsg.includes('authentication required');
    const safeDetails = isSafeUserError
      ? rawMsg
      : 'Unable to initialize subscription right now. Please try again.';
    return sendJson(res, 400, {
      error: 'Unable to process subscription request',
      details: safeDetails,
    });
  }
}
