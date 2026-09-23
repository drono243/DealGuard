import { authenticateRequest } from '../../src/server/supabaseAdmin';
import { cancelSubscription } from '../../src/server/subscriptionService';
import { sendJson } from '../../src/server/apiUtils';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    const result = await cancelSubscription(user.id);
    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/cancel]:', error);
    return sendJson(res, 400, { error: error?.message || 'Failed to cancel subscription' });
  }
}
