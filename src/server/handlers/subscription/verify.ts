import { authenticateRequest } from '../../supabaseAdmin.js';
import {
  verifySubscriptionAuthorization,
  SubscriptionServiceError,
} from '../../subscriptionService.js';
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

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 30, windowMs: 60000, prefix: 'sub-verify-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Rate Limiting: Max 20 verification attempts per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'sub-verify' })) {
      return;
    }

    const body = await parseJsonBody(req, 64 * 1024);
    const { paymentId, subscriptionId, signature } = body || {};

    if (!paymentId || !subscriptionId || !signature) {
      return sendJson(res, 400, { error: 'Missing required authorization parameters' });
    }

    if (
      typeof paymentId !== 'string' ||
      typeof subscriptionId !== 'string' ||
      typeof signature !== 'string'
    ) {
      return sendJson(res, 400, { error: 'Invalid parameter formats for authorization verification.' });
    }

    const trimmedPayId = paymentId.trim();
    const trimmedSubId = subscriptionId.trim();
    const trimmedSig = signature.trim();

    // Verify parameter structure: Razorpay payment IDs, subscription IDs, and 64-char hex signature
    if (
      !/^[a-zA-Z0-9_-]{8,64}$/.test(trimmedPayId) ||
      !/^[a-zA-Z0-9_-]{8,64}$/.test(trimmedSubId) ||
      !/^[a-fA-F0-9]{64}$/.test(trimmedSig)
    ) {
      return sendJson(res, 400, { error: 'Invalid payment or signature identifier format.' });
    }

    const result = await verifySubscriptionAuthorization({
      userId: user.id,
      paymentId: trimmedPayId,
      subscriptionId: trimmedSubId,
      signature: trimmedSig,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, {
        error: error.message,
        details: error.message,
        code: error.code,
      });
    }
    console.error('[DealGuard API Error: /api/subscription/verify]:', error?.message || error);
    return sendJson(res, 503, {
      error: 'Unable to verify subscription payment right now. Please try again shortly.',
    });
  }
}
