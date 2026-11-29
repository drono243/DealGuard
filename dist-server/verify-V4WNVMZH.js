import {
  verifySubscriptionAuthorization
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  parseJsonBody,
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/subscription/verify.ts
async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader?.("Allow", "POST");
      return sendJson(res, 405, { error: "Method not allowed" });
    }
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);
    if (!user) {
      return sendJson(res, 401, { error: "Authentication required. Please log in." });
    }
    const { enforceRateLimit } = await import("./rateLimiter-XZQJ2S3T.js");
    if (enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 6e4, prefix: "sub-verify" })) {
      return;
    }
    const body = await parseJsonBody(req);
    const { paymentId, subscriptionId, signature } = body || {};
    if (!paymentId || !subscriptionId || !signature) {
      return sendJson(res, 400, { error: "Missing required authorization parameters" });
    }
    if (typeof paymentId !== "string" || typeof subscriptionId !== "string" || typeof signature !== "string") {
      return sendJson(res, 400, { error: "Invalid parameter formats for authorization verification." });
    }
    const trimmedPayId = paymentId.trim();
    const trimmedSubId = subscriptionId.trim();
    const trimmedSig = signature.trim();
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(trimmedPayId) || !/^[a-zA-Z0-9_-]{8,64}$/.test(trimmedSubId) || !/^[a-fA-F0-9]{64}$/.test(trimmedSig)) {
      return sendJson(res, 400, { error: "Invalid payment or signature identifier format." });
    }
    const result = await verifySubscriptionAuthorization({
      userId: user.id,
      paymentId: trimmedPayId,
      subscriptionId: trimmedSubId,
      signature: trimmedSig
    });
    return sendJson(res, 200, result);
  } catch (error) {
    console.error("[DealGuard API Error: /api/subscription/verify]:", error);
    return sendJson(res, 400, {
      error: error?.message || "Verification failed"
    });
  }
}
export {
  handler as default
};
