import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { generateContentStrategy } from '../../src/server/contentAnalyzer.js';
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
    const goals = (body?.goals || body?.goal || '').trim();

    if (!niche && !audience && !goals) {
      return sendJson(res, 400, {
        error: 'Please describe your niche, audience, and goals to build your content strategy.',
      });
    }

    const result = await generateContentStrategy({
      niche: niche || 'Creator Niche',
      audience: audience || 'Target Community',
      goals: goals || 'Build Long-Term Authority and Audience Trust',
      platform: body?.platform,
      competitorInsights: body?.competitorInsights,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    const statusCode = error?.status || 500;
    console.error(`[DealGuard API Error: /api/content/strategy]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to generate strategy. Please try again.',
    });
  }
}
