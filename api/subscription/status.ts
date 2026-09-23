import { authenticateRequest } from '../../src/server/supabaseAdmin';
import { getSubscriptionStatus } from '../../src/server/subscriptionService';
import { sendJson } from '../../src/server/apiUtils';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader?.('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    const status = await getSubscriptionStatus(user.id);
    return sendJson(res, 200, status);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/status]:', error);
    return sendJson(res, 500, { error: 'Failed to retrieve subscription status' });
  }
}
