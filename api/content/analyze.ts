import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { analyzeCompetitorContent } from '../../src/server/contentAnalyzer.js';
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
    const content = (body?.content || body?.transcript || '').trim();

    if (!content) {
      return sendJson(res, 400, { error: 'Please provide the competitor transcript, caption, or content text to analyze.' });
    }

    if (content.length < 20) {
      return sendJson(res, 400, { error: 'Content is too short to analyze. Please provide at least a few sentences or full transcript.' });
    }

    if (content.length > 50000) {
      return sendJson(res, 400, { error: 'Content exceeds the 50,000 character limit.' });
    }

    const result = await analyzeCompetitorContent({
      content,
      niche: body?.niche,
      audience: body?.audience,
      platform: body?.platform,
      competitorName: body?.competitorName,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    const statusCode = error?.status || (error?.retryable ? 503 : 500);
    console.error(`[DealGuard API Error: /api/content/analyze]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to analyze content. Please try again.',
      code: error?.code,
    });
  }
}
