import { authenticateRequest } from '../../src/server/supabaseAdmin';
import { getSubscriptionStatus } from '../../src/server/subscriptionService';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const status = await getSubscriptionStatus(user.id);
    return res.status(200).json(status);
  } catch (error: any) {
    console.error('Error in /api/subscription/status:', error);
    return res.status(500).json({ error: 'Failed to retrieve subscription status' });
  }
}
