import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { startSubscriptionTrial } from '../../src/server/subscriptionService.js';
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
    const billingCycle = body?.billingCycle === 'yearly' ? 'yearly' : 'monthly';

    const result = await startSubscriptionTrial(user.id, user.email || '', billingCycle);
    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/subscription/create]:', error);
    const errorMessage = error?.message || 'Failed to initialize subscription trial';
    return sendJson(res, 400, {
      error: 'Unable to create subscription',
      details: errorMessage,
    });
  }
}
