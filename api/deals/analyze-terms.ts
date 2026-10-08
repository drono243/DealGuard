import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { getSubscriptionStatus } from '../../src/server/subscriptionService.js';
import { analyzeContractText } from '../../src/server/contractAnalyzer.js';
import { sendJson, parseJsonBody } from '../../src/server/apiUtils.js';
import { enforceRateLimit } from '../../src/server/rateLimiter.js';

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

    // Rate Limiting: Max 20 contract analyses per minute per user
    if (enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'analyze-terms' })) {
      return;
    }

    // Subscription Access Control: Verify active trial or paid subscription
    const subStatus = await getSubscriptionStatus(user.id);
    if (!subStatus.isPremium) {
      return sendJson(res, 403, {
        error: 'An active subscription or free trial is required to analyze contract terms.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
    }

    const body = await parseJsonBody(req);
    
    // Server-side validation:
    // 1. Validate that the contract text exists and is a string
    const rawText = body?.text ?? body?.agreementText;
    if (typeof rawText !== 'string') {
      return sendJson(res, 400, { error: 'Paste your agreement or deal terms first.' });
    }

    // 2. Validate maximum length (100,000 characters)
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

    // Return safe message without leaking internal paths or raw driver details
    const safeErrorMessage =
      statusCode === 400
        ? error?.message || 'Invalid agreement text.'
        : 'Failed to analyze agreement. Please check your connection and try again.';

    return sendJson(res, statusCode, {
      error: safeErrorMessage,
      code: error?.code,
      retryable: Boolean(error?.retryable),
    });
  }
}

