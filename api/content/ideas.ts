import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { generateContentIdeas } from '../../src/server/contentAnalyzer.js';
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
    const niche = (body?.niche || '').trim();
    const audience = (body?.audience || '').trim();

    if (!niche && !audience && !body?.competitorContext) {
      return sendJson(res, 400, {
        error: 'Please specify your niche or audience to generate relevant content ideas.',
      });
    }

    const result = await generateContentIdeas({
      niche: niche || 'Content Creator',
      audience: audience || 'Target Followers',
      platform: body?.platform || 'Instagram Reels / YouTube Shorts',
      goal: body?.goal || 'Build Authority & Educate',
      competitorContext: body?.competitorContext,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    const statusCode = error?.status || 500;
    console.error(`[DealGuard API Error: /api/content/ideas]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to generate ideas. Please try again.',
    });
  }
}
