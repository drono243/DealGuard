import {
  activateCardlessTrial,
  createPaidSubscription,
  startSubscriptionTrial
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  parseJsonBody,
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/subscription/create.ts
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
    if (enforceRateLimit(req, res, user.id, { limit: 20, windowMs: 6e4, prefix: "sub-create" })) {
      return;
    }
    const body = await parseJsonBody(req);
    const action = body?.action || (body?.isTrial ? "trial" : void 0);
    const billingCycle = body?.billingCycle === "yearly" ? "yearly" : "monthly";
    if (action === "trial") {
      const result2 = await activateCardlessTrial(user.id, user.email || "");
      return sendJson(res, 200, result2);
    }
    if (action === "paid") {
      const result2 = await createPaidSubscription(user.id, user.email || "", billingCycle);
      return sendJson(res, 200, result2);
    }
    const result = await startSubscriptionTrial(user.id, user.email || "", billingCycle);
    return sendJson(res, 200, result);
  } catch (error) {
    console.error("[DealGuard API Error: /api/subscription/create]:", error);
    const errorMessage = error?.message || "Failed to initialize subscription";
    return sendJson(res, 400, {
      error: "Unable to process subscription request",
      details: errorMessage
    });
  }
}
export {
  handler as default
};
