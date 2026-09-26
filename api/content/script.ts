import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { buildScript } from '../../src/server/contentAnalyzer.js';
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
    const ideaTitle = (body?.ideaTitle || body?.title || '').trim();
    const coreAngle = (body?.coreAngle || body?.angle || '').trim();

    if (!ideaTitle && !coreAngle) {
      return sendJson(res, 400, {
        error: 'Please provide the idea title and core angle to build the script.',
      });
    }

    const result = await buildScript({
      ideaTitle: ideaTitle || 'Original Creator Video',
      coreAngle: coreAngle || ideaTitle,
      hook: body?.hook,
      platform: body?.platform,
      duration: body?.duration || '30 sec',
      tone: body?.tone || 'Direct & Educational',
      niche: body?.niche,
      audience: body?.audience,
      cta: body?.cta,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    const statusCode = error?.status || 500;
    console.error(`[DealGuard API Error: /api/content/script]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to build script. Please try again.',
    });
  }
}
