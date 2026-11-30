import { createMonthlyPlan, createYearlyPlan } from '../../src/server/razorpayClient.js';
import { authenticateRequest, isProductionRuntime } from '../../src/server/supabaseAdmin.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 10, windowMs: 60000, prefix: 'plan-setup-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required' });
    }

    // Protection: Deny-by-default unless explicitly enabled in non-production setup mode
    if (isProductionRuntime() || process.env.ALLOW_PLAN_SETUP !== 'true') {
      return sendJson(res, 403, { error: 'Plan initialization is restricted to administrator setup.' });
    }

    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (adminEmails.length > 0 && (!user.email || !adminEmails.includes(user.email.toLowerCase()))) {
      return sendJson(res, 403, { error: 'Administrator privileges required.' });
    }

    if (await enforceRateLimit(req, res, user.id, { limit: 5, windowMs: 60000, prefix: 'plan-setup' })) {
      return;
    }

    const body = await parseJsonBody(req, 64 * 1024);
    const planType = body?.planType === 'monthly' || body?.planType === 'yearly' ? body.planType : 'all';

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
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('Plan setup error:', error?.message || error);
    return sendJson(res, 400, { error: 'Failed to create plan. Please verify server Razorpay configuration.' });
  }
}
