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

    const body = await parseJsonBody(req);
    const { paymentId, subscriptionId, signature } = body || {};

    if (!paymentId || !subscriptionId || !signature) {
      return sendJson(res, 400, { error: 'Missing required authorization parameters' });
    }

    const result = await verifySubscriptionAuthorization({
      userId: user.id,
      paymentId,
      subscriptionId,
      signature,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/verify]:', error);
    return sendJson(res, 400, {
      error: error?.message || 'Verification failed',
    });
  }
}
