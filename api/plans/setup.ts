import { createMonthlyPlan } from '../../src/server/razorpayClient';
import { authenticateRequest } from '../../src/server/supabaseAdmin';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const plan = await createMonthlyPlan('DealGuard Pro', 39900);
    return res.status(200).json({
      message: 'Plan created successfully in Razorpay! Add RAZORPAY_PLAN_ID to your environment variables.',
      plan,
    });
  } catch (error: any) {
    console.error('Plan setup error:', error);
    return res.status(400).json({ error: error.message || 'Failed to create plan' });
  }
}
