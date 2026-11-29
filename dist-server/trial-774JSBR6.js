import {
  activateCardlessTrial
} from "./chunk-LIIAKB2D.js";
import "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/subscription/trial.ts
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
    if (enforceRateLimit(req, res, user.id, { limit: 15, windowMs: 6e4, prefix: "sub-trial" })) {
      return;
    }
    const result = await activateCardlessTrial(user.id, user.email || "");
    return sendJson(res, 200, result);
  } catch (error) {
    console.error("[DealGuard API Error: /api/subscription/trial]:", error);
    const errorMessage = error?.message || "Failed to activate free trial";
    return sendJson(res, 400, {
      error: "Unable to activate free trial",
      details: errorMessage
    });
  }
}
export {
  handler as default
};
