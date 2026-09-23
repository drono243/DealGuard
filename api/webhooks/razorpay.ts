import { processRazorpayWebhook } from '../../src/server/subscriptionService';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function getRawBody(readable: any): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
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
      return res.status(400).json({ error: 'Missing X-Razorpay-Signature header' });
    }

    const payloadText = rawBuffer.toString('utf8');
    let parsedPayload: any;
    try {
      parsedPayload = JSON.parse(payloadText);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }

    const result = await processRazorpayWebhook({
      rawBody: rawBuffer,
      signature: String(signature),
      eventId: eventId ? String(eventId) : undefined,
      payload: parsedPayload,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    return res.status(400).json({ error: error.message || 'Webhook processing failed' });
  }
}
