import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { findContentGaps } from '../../src/server/contentAnalyzer.js';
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
    let contents: string[] = [];

    if (Array.isArray(body?.contents)) {
      contents = body.contents
        .map((c: any) => (typeof c === 'string' ? c.trim() : ''))
        .filter((c: string) => c.length >= 15);
    } else if (typeof body?.combinedContent === 'string' && body.combinedContent.trim()) {
      // Split by double newline or custom delimiter if single combined text provided
      contents = body.combinedContent
        .split(/(?:\r?\n){2,}|---|==+/g)
        .map((c: string) => c.trim())
        .filter((c: string) => c.length >= 15);
    }

    if (contents.length < 2) {
      return sendJson(res, 400, {
        error: 'Please provide at least 2 distinct competitor posts or transcripts to compare and identify gaps.',
      });
    }

    if (contents.length > 25) {
      contents = contents.slice(0, 25);
    }

    const result = await findContentGaps({
      contents,
      niche: body?.niche,
      audience: body?.audience,
      platform: body?.platform,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    const statusCode = error?.status || 500;
    console.error(`[DealGuard API Error: /api/content/gaps]: ${error?.message || error}`);
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to detect content gaps. Please try again.',
    });
  }
}
