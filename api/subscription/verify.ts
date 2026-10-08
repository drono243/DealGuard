import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { verifySubscriptionAuthorization } from '../../src/server/subscriptionService.js';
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

    // Rate Limiting: Max 20 verification attempts per minute per user
    const { enforceRateLimit } = await import('../../src/server/rateLimiter.js');
    if (enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'sub-verify' })) {
      return;
    }

    const body = await parseJsonBody(req);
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
    console.error('[DealGuard API Error: /api/subscription/verify]:', error);
    return sendJson(res, 400, {
      error: error?.message || 'Verification failed',
    });
  }
}
