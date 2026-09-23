import { processRazorpayWebhook } from '../../src/server/subscriptionService.js';
import { sendJson } from '../../src/server/apiUtils.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function getRawBody(readable: any): Promise<Buffer> {
  // If express.raw() already parsed it into a Buffer
  if (Buffer.isBuffer(readable.body)) {
    return readable.body;
  }
  if (typeof readable.body === 'string') {
    return Buffer.from(readable.body, 'utf8');
  }

  const chunks: Buffer[] = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const rawBuffer = await getRawBody(req);
    const signature =
      req.headers['x-razorpay-signature'] ||
      req.headers['X-Razorpay-Signature'];
    const eventId =
      req.headers['x-razorpay-event-id'] ||
      req.headers['X-Razorpay-Event-Id'];

    if (!signature) {
      return sendJson(res, 400, { error: 'Missing X-Razorpay-Signature header' });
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
      eventId: eventId ? String(eventId) : undefined,
      payload: parsedPayload,
    });

    return sendJson(res, 200, result);
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    return sendJson(res, 400, { error: error?.message || 'Webhook processing failed' });
  }
}
