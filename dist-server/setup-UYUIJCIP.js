import {
  createMonthlyPlan,
  createYearlyPlan
} from "./chunk-5HBBLWN6.js";
import {
  authenticateRequest
} from "./chunk-XU7JEELR.js";
import {
  parseJsonBody,
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/plans/setup.ts
async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader?.("Allow", "POST");
      return sendJson(res, 405, { error: "Method not allowed" });
    }
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);
    if (!user) {
      return sendJson(res, 401, { error: "Authentication required" });
    }
    if (process.env.NODE_ENV === "production") {
      return sendJson(res, 403, { error: "Plan initialization is restricted to administrator setup." });
    }
    const { enforceRateLimit } = await import("./rateLimiter-XZQJ2S3T.js");
    if (enforceRateLimit(req, res, user.id, { limit: 5, windowMs: 6e4, prefix: "plan-setup" })) {
      return;
    }
    const body = await parseJsonBody(req);
    const planType = body?.planType || "all";
    let result = {};
    if (planType === "monthly" || planType === "all") {
      const monthly = await createMonthlyPlan("DealGuard Pro (Monthly)", 39900);
      result.monthlyPlan = monthly;
    }
    if (planType === "yearly" || planType === "all") {
      const yearly = await createYearlyPlan("DealGuard Pro (Yearly)", 359900);
      result.yearlyPlan = yearly;
    }
    return sendJson(res, 200, {
      message: "Plans created successfully in Razorpay! Add the plan IDs to your environment variables.",
      result
    });
  } catch (error) {
    console.error("Plan setup error:", error);
    return sendJson(res, 400, { error: error?.message || "Failed to create plan" });
  }
}
export {
  handler as default
};
