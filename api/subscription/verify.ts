import { authenticateRequest } from '../../src/server/supabaseAdmin';
import { verifySubscriptionAuthorization } from '../../src/server/subscriptionService';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const { paymentId, subscriptionId, signature } = req.body || {};

    if (!paymentId || !subscriptionId || !signature) {
      return res.status(400).json({ error: 'Missing required authorization parameters' });
    }

    const result = await verifySubscriptionAuthorization({
      userId: user.id,
      paymentId,
      subscriptionId,
      signature,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Error in /api/subscription/verify:', error);
    return res.status(400).json({ error: error.message || 'Verification failed' });
  }
}
