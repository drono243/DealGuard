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
    
    // Server-side validation:
    // 1. Validate that the contract text exists and is a string
    const rawText = body?.text ?? body?.agreementText;
    if (typeof rawText !== 'string') {
      return sendJson(res, 400, { error: 'Paste your agreement or deal terms first.' });
    }

    // 2. Validate that it is no more than 100,000 characters
    if (rawText.length > 100000) {
      return sendJson(res, 400, { error: 'Contract text exceeds the 100,000 character limit.' });
    }

    const text = rawText.trim();

    if (!text) {
      return sendJson(res, 400, { error: 'Paste your agreement or deal terms first.' });
    }

    if (text.length < 20) {
      return sendJson(res, 400, { error: 'Agreement text is too short. Please provide the key terms or contract clauses.' });
    }

    const analysis = await analyzeContractText(text);
    return sendJson(res, 200, analysis);
  } catch (error: any) {
    const statusCode = error?.status || (error?.retryable ? 503 : 500);
    console.error(
      `[DealGuard API Error: /api/deals/analyze-terms] status=${statusCode} code=${error?.code || 'UNKNOWN'}: ${error?.message || error}`
    );
    return sendJson(res, statusCode, {
      error: error?.message || 'Failed to analyze agreement. Please check your connection and try again.',
      code: error?.code,
      retryable: Boolean(error?.retryable),
    });
  }
}

