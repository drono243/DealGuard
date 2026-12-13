import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { getSubscriptionStatus, SubscriptionServiceError } from '../../src/server/subscriptionService.js';
import { extractDealDetailsFromText } from '../../src/server/dealExtractor.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 40, windowMs: 60000, prefix: 'extract-deal-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    if (await enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 60000, prefix: 'extract-deal' })) {
      return;
    }

    const subStatus = await getSubscriptionStatus(user.id);
    if (!subStatus.isPremium) {
      return sendJson(res, 403, {
        error: 'An active subscription or free trial is required to extract deal terms automatically.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
    }

    const body = await parseJsonBody(req, 512 * 1024);
    const rawText = body?.text ?? body?.documentText;

    if (typeof rawText !== 'string' || !rawText.trim()) {
      return sendJson(res, 400, { error: 'Paste contract, brief, or invoice text first.' });
    }

    if (rawText.trim().length < 20) {
      return sendJson(res, 400, { error: 'Text is too short to extract deal details.' });
    }

    if (rawText.length > 100000) {
      return sendJson(res, 400, { error: 'Document text exceeds the 100,000 character limit.' });
    }

    const extracted = await extractDealDetailsFromText(rawText.trim());
    return sendJson(res, 200, extracted);
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }

    const statusCode = error?.status || (error?.retryable ? 503 : 500);
    return sendJson(res, statusCode, {
      error:
        statusCode === 400
          ? error?.message || 'Invalid document text.'
          : error?.message || 'Failed to extract deal details. You can still enter fields manually.',
      code: error?.code,
      retryable: Boolean(error?.retryable),
    });
  }
}
