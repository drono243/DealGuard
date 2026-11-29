import {
  getSubscriptionStatus
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/subscription/status.ts
async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader?.("Allow", "GET");
      return sendJson(res, 405, { error: "Method not allowed" });
    }
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);
    if (!user) {
      return sendJson(res, 401, { error: "Authentication required. Please log in." });
    }
    const { enforceRateLimit } = await import("./rateLimiter-XZQJ2S3T.js");
    if (enforceRateLimit(req, res, user.id, { limit: 60, windowMs: 6e4, prefix: "sub-status" })) {
      return;
    }
    const status = await getSubscriptionStatus(user.id);
    return sendJson(res, 200, status);
  } catch (error) {
    console.error("[DealGuard API Error: /api/subscription/status]:", error);
    return sendJson(res, 500, { error: "Failed to retrieve subscription status" });
  }
}
export {
  handler as default
};
