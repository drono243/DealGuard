import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { analyzeContractText } from '../../src/server/contractAnalyzer.js';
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
    const text = (body?.text || '').trim();

    if (!text) {
      return sendJson(res, 400, { error: 'Paste your agreement or deal terms first.' });
    }

    if (text.length < 20) {
      return sendJson(res, 400, { error: 'Agreement text is too short. Please provide the key terms or contract clauses.' });
    }

    if (text.length > 100000) {
      return sendJson(res, 400, { error: 'Agreement text exceeds the 100,000 character limit. Please shorten or paste the relevant deal sections.' });
    }

    const analysis = await analyzeContractText(text);
    return sendJson(res, 200, analysis);
  } catch (error: any) {
    console.error('[DealGuard API Error: /api/deals/analyze-terms]:', error?.message);
    return sendJson(res, 500, {
      error: error?.message || 'Failed to analyze agreement. Please check your connection and try again.',
    });
  }
}
