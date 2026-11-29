import {
  enforceRateLimit,
  getClientIp
} from "./chunk-6CKQU4BV.js";
import {
  processRazorpayWebhook
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import "./chunk-XU7JEELR.js";
import {
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/webhooks/razorpay.ts
var config = {
  api: {
    bodyParser: false
  }
};
async function getRawBody(readable, maxSizeBytes = 1024 * 1024) {
  if (Buffer.isBuffer(readable.body)) {
    if (readable.body.length > maxSizeBytes) {
      throw new Error("Webhook payload size exceeds limit.");
    }
    return readable.body;
  }
  if (typeof readable.body === "string") {
    const buf = Buffer.from(readable.body, "utf8");
    if (buf.length > maxSizeBytes) {
      throw new Error("Webhook payload size exceeds limit.");
    }
    return buf;
  }
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of readable) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > maxSizeBytes) {
      throw new Error("Webhook payload size exceeds limit.");
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader?.("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const clientIp = getClientIp(req);
  if (enforceRateLimit(req, res, clientIp, { limit: 120, windowMs: 6e4, prefix: "rzp-webhook" })) {
    return;
  }
  try {
    const rawBuffer = await getRawBody(req);
    const signature = req.headers["x-razorpay-signature"] || req.headers["X-Razorpay-Signature"];
    const eventId = req.headers["x-razorpay-event-id"] || req.headers["X-Razorpay-Event-Id"];
    if (!signature || typeof signature !== "string") {
      return sendJson(res, 400, { error: "Missing or invalid X-Razorpay-Signature header" });
    }
    const payloadText = rawBuffer.toString("utf8");
    let parsedPayload;
    try {
      parsedPayload = JSON.parse(payloadText);
    } catch {
      return sendJson(res, 400, { error: "Invalid JSON payload" });
    }
    const result = await processRazorpayWebhook({
      rawBody: rawBuffer,
      signature: String(signature),
      eventId: eventId ? String(eventId) : void 0,
      payload: parsedPayload
    });
    return sendJson(res, 200, result);
  } catch (error) {
    console.error("[DealGuard Webhook Error]:", error?.message || error);
    return sendJson(res, 400, { error: "Webhook processing failed" });
  }
}
export {
  config,
  handler as default
};
