import { processRazorpayWebhook, SubscriptionServiceError } from '../../src/server/subscriptionService.js';
import { sendJson, PayloadTooLargeError } from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_WEBHOOK_BYTES = 1024 * 1024;

async function getRawBody(readable: any, maxSizeBytes = MAX_WEBHOOK_BYTES): Promise<Buffer> {
  const rawContentLength = readable?.headers?.['content-length'] ?? readable?.headers?.['Content-Length'];
  if (rawContentLength !== undefined) {
    const parsedLength = Number(Array.isArray(rawContentLength) ? rawContentLength[0] : rawContentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxSizeBytes) {
      throw new PayloadTooLargeError(maxSizeBytes);
    }
  }

  // If express.raw() already parsed it into a Buffer
  if (Buffer.isBuffer(readable.body)) {
    if (readable.body.length > maxSizeBytes) {
      throw new PayloadTooLargeError(maxSizeBytes);
    }
    return readable.body;
  }
  if (typeof readable.body === 'string') {
    const buf = Buffer.from(readable.body, 'utf8');
    if (buf.length > maxSizeBytes) {
      throw new PayloadTooLargeError(maxSizeBytes);
    }
    return buf;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of readable) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > maxSizeBytes) {
      try {
        readable.pause?.();
        readable.destroy?.();
      } catch {}
      throw new PayloadTooLargeError(maxSizeBytes);
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  // Rate Limiting by client IP: Max 120 webhook calls per minute
  const clientIp = getClientIp(req);
  if (await enforceRateLimit(req, res, clientIp, { limit: 120, windowMs: 60000, prefix: 'rzp-webhook' })) {
    return;
  }

  try {
    const rawBuffer = await getRawBody(req, MAX_WEBHOOK_BYTES);
    const signature =
      req.headers['x-razorpay-signature'] ||
      req.headers['X-Razorpay-Signature'];

    if (!signature || typeof signature !== 'string') {
      return sendJson(res, 400, { error: 'Missing or invalid X-Razorpay-Signature header' });
    }

    const payloadText = rawBuffer.toString('utf8');
    let parsedPayload: any;
    try {
      parsedPayload = JSON.parse(payloadText);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON payload' });
    }

    const result = await processRazorpayWebhook({
      rawBody: rawBuffer,
      signature: String(signature),
      payload: parsedPayload,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError) {
      return sendJson(res, 413, { error: error.message, code: error.code });
    }
    if (error instanceof SubscriptionServiceError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[DealGuard Webhook Error]:', error?.message || error);
    return sendJson(res, 400, { error: 'Webhook processing failed' });
  }
}
