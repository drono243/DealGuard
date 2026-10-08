import { createMonthlyPlan, createYearlyPlan } from '../../src/server/razorpayClient.js';
import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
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
      return sendJson(res, 401, { error: 'Authentication required' });
    }

    // Protection: Disallow arbitrary users from creating Razorpay plans in production
    if (process.env.NODE_ENV === 'production') {
      return sendJson(res, 403, { error: 'Plan initialization is restricted to administrator setup.' });
    }

    const { enforceRateLimit } = await import('../../src/server/rateLimiter.js');
    if (enforceRateLimit(req, res, user.id, { limit: 5, windowMs: 60000, prefix: 'plan-setup' })) {
      return;
    }

    const body = await parseJsonBody(req);
    const planType = body?.planType || 'all';

    let result: any = {};
    if (planType === 'monthly' || planType === 'all') {
      const monthly = await createMonthlyPlan('DealGuard Pro (Monthly)', 39900);
      result.monthlyPlan = monthly;
    }
    if (planType === 'yearly' || planType === 'all') {
      const yearly = await createYearlyPlan('DealGuard Pro (Yearly)', 359900);
      result.yearlyPlan = yearly;
    }

    return sendJson(res, 200, {
      message: 'Plans created successfully in Razorpay! Add the plan IDs to your environment variables.',
      result,
    });
  } catch (error: any) {
    console.error('Plan setup error:', error);
    return sendJson(res, 400, { error: error?.message || 'Failed to create plan' });
  }
}
