import { authenticateRequest } from '../../supabaseAdmin.js';
import {
  startSubscriptionTrial,
  activateCardlessTrial,
  createPaidSubscription,
  SubscriptionServiceError,
} from '../../subscriptionService.js';
import { RazorpayApiError } from '../../razorpayClient.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    // Pre-auth IP rate limit before token validation
    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 30, windowMs: 60000, prefix: 'sub-create-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 20 subscription creations per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'sub-create' })) {
      return;
    }

    const body = await parseJsonBody(req, 64 * 1024);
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
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    if (error instanceof SubscriptionServiceError || error instanceof RazorpayApiError) {
      return sendJson(res, error.status, {
        error: 'Unable to process subscription request',
        details: error.message,
        code: error.code,
      });
    }
    console.error('[DealGuard API Error: /api/subscription/create]:', error?.message || error);
    const rawMsg = typeof error?.message === 'string' ? error.message : '';
    const isSafeUserError =
      rawMsg.includes('already been used') ||
      rawMsg.includes('Plan ID is missing') ||
      rawMsg.includes('RAZORPAY_') ||
      rawMsg.includes('authentication required');
    const safeDetails = isSafeUserError
      ? rawMsg
      : 'Unable to initialize subscription right now. Please try again.';
    return sendJson(res, isSafeUserError ? 400 : 503, {
      error: 'Unable to process subscription request',
      details: safeDetails,
    });
  }
}
