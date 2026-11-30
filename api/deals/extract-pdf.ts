import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { getSubscriptionStatus, SubscriptionServiceError } from '../../src/server/subscriptionService.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export const config = {
  runtime: 'nodejs',
  api: {
    bodyParser: {
      sizeLimit: '35mb',
    },
    responseLimit: '10mb',
  },
  maxDuration: 60,
};

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, {
        error: 'Method not allowed. Use POST.',
        code: 'METHOD_NOT_ALLOWED',
        retryable: false,
      });
    }

    // Pre-auth IP rate limit before token validation
    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 30, windowMs: 60000, prefix: 'extract-pdf-ip' })) {
      return;
    }

    // Authenticate user request safely
    let user = null;
    try {
      const authHeader = req.headers?.authorization || req.headers?.Authorization;
      user = await authenticateRequest(authHeader);
    } catch (authErr) {
      console.warn('[DealGuard] Auth verification warning in extract-pdf:', authErr);
    }

    if (!user) {
      return sendJson(res, 401, {
        error: 'Authentication required. Please log in to extract PDF contracts.',
        code: 'UNAUTHORIZED',
        retryable: false,
      });
    }

    // Rate Limiting: Max 15 PDF extractions per minute per user
    if (await enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 60000, prefix: 'extract-pdf' })) {
      return;
    }

    // Subscription Access Control: Verify active trial or paid subscription
    const subStatus = await getSubscriptionStatus(user.id);
    if (!subStatus.isPremium) {
      return sendJson(res, 403, {
        error: 'An active subscription or free trial is required to extract PDF contracts.',
        code: 'SUBSCRIPTION_REQUIRED',
        retryable: false,
      });
    }

    // Parse JSON body (up to 30MB for base64 PDF payloads)
    let body: any = null;
    try {
      body = await parseJsonBody(req, 30 * 1024 * 1024);
    } catch (parseErr: any) {
      if (parseErr instanceof PayloadTooLargeError) {
        return sendJson(res, 413, {
          error: 'PDF file is too large. Maximum supported file size is 20MB.',
          code: parseErr.code,
          retryable: false,
        });
      }
      if (parseErr instanceof InvalidJsonError) {
        return sendJson(res, 400, {
          error: 'Unable to read this PDF. Please upload a valid PDF contract.',
          code: parseErr.code,
          retryable: false,
        });
      }
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    if (!body || !body.fileData) {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Sanitize fileName to prevent path traversal or header injection
    const rawFileName = typeof body.fileName === 'string' ? body.fileName : 'contract.pdf';
    const fileName = rawFileName
      .replace(/[\/\\]/g, '_')
      .replace(/\.\./g, '_')
      .replace(/[\x00-\x1f\x7f]/g, '')
      .slice(0, 150) || 'contract.pdf';

    let base64Data = body.fileData;

    if (typeof base64Data !== 'string') {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Strip Data URL scheme if present (e.g. data:application/pdf;base64,...)
    if (base64Data.includes(',')) {
      base64Data = base64Data.split(',')[1];
    }

    // Decode base64 to buffer
    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64Data, 'base64');
    } catch {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Validate empty PDF
    if (!buffer || buffer.length === 0) {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Validate buffer size (Max 20MB)
    const MAX_SIZE_BYTES = 20 * 1024 * 1024;
    if (buffer.length > MAX_SIZE_BYTES) {
      return sendJson(res, 400, {
        error: 'PDF file is too large. Maximum supported file size is 20MB.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Validate PDF magic bytes: '%PDF-'
    // In valid PDFs, %PDF- must appear within the first 1024 bytes
    const header = buffer.subarray(0, Math.min(1024, buffer.length)).toString('latin1');
    if (!header.includes('%PDF-')) {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Extract text using PDFParse (lazy-loaded to avoid heavy memory usage at server boot)
    let textResult: any = null;
    let parser: any = null;
    let parseTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      await import('pdf-parse/worker');
      const { PDFParse } = await import('pdf-parse');
      parser = new PDFParse({ data: buffer });
      textResult = await Promise.race([
        parser.getText(),
        new Promise((_, reject) => {
          parseTimer = setTimeout(() => {
            reject(new Error('PDF parsing timed out after 20 seconds.'));
          }, 20000);
        }),
      ]);
    } catch (parseErr: any) {
      console.error('[DealGuard PDF Extraction Error]:', parseErr?.message || parseErr);
      const msg = (parseErr?.message || '').toLowerCase();
      if (msg.includes('password') || msg.includes('encrypted')) {
        return sendJson(res, 400, {
          error: 'This PDF is password-protected. Please upload an unlocked PDF contract.',
          code: 'PDF_PARSE_ERROR',
          retryable: false,
        });
      }
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    } finally {
      if (parseTimer) clearTimeout(parseTimer);
      if (parser) {
        try {
          await parser.destroy();
        } catch {}
      }
    }

    let rawText = (textResult?.text || '').trim();

    // Remove pagination artifacts like "-- 1 of 3 --" or excessive blank lines
    rawText = rawText
      .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (!rawText || rawText.length < 5) {
      return sendJson(res, 400, {
        error: 'Unable to read this PDF. Please upload a valid PDF contract.',
        code: 'PDF_PARSE_ERROR',
        retryable: false,
      });
    }

    // Check maximum contract character limit
    const MAX_CHARS = 100000;
    let truncated = false;
    let finalText = rawText;
    if (rawText.length > MAX_CHARS) {
      finalText = rawText.slice(0, MAX_CHARS);
      truncated = true;
    }

    const pageCount =
      typeof textResult?.total === 'number' && textResult.total > 0
        ? textResult.total
        : Array.isArray(textResult?.pages) && textResult.pages.length > 0
        ? textResult.pages.length
        : 1;

    return sendJson(res, 200, {
      text: finalText,
      charCount: finalText.length,
      pageCount,
      truncated,
      fileName,
      fileSize: buffer.length,
    });
  } catch (error: any) {
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, {
        error: error.message,
        code: error.code,
        retryable: error.status >= 500,
      });
    }
    console.error('[DealGuard PDF Route Unexpected Error]:', error?.message || error);
    return sendJson(res, 502, {
      error: 'PDF extraction failed. Please try again.',
      code: 'PDF_EXTRACTION_ERROR',
      retryable: true,
    });
  }
}
