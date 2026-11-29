// src/server/razorpayClient.ts
import crypto from "crypto";
function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
  const monthlyPlanId = process.env.RAZORPAY_MONTHLY_PLAN_ID || process.env.RAZORPAY_PLAN_ID || "";
  const yearlyPlanId = process.env.RAZORPAY_YEARLY_PLAN_ID || "";
  return { keyId, keySecret, webhookSecret, monthlyPlanId, yearlyPlanId };
}
function getPlanDetailsForCycle(cycle = "monthly") {
  const config = getRazorpayConfig();
  if (cycle === "yearly") {
    const planId2 = config.yearlyPlanId;
    if (!planId2) {
      throw new Error(
        "Razorpay Yearly Plan ID is missing. Please set RAZORPAY_YEARLY_PLAN_ID in your environment."
      );
    }
    return {
      planId: planId2,
      amount: 359900,
      // ₹3,599 in paise
      currency: "INR",
      interval: "yearly",
      planName: "DealGuard Pro (Yearly)",
      totalCount: 5
      // 5 years
    };
  }
  const planId = config.monthlyPlanId;
  if (!planId) {
    throw new Error(
      "Razorpay Monthly Plan ID is missing. Please set RAZORPAY_MONTHLY_PLAN_ID or RAZORPAY_PLAN_ID in your environment."
    );
  }
  return {
    planId,
    amount: 39900,
    // ₹399 in paise
    currency: "INR",
    interval: "monthly",
    planName: "DealGuard Pro (Monthly)",
    totalCount: 60
    // 5 years of months
  };
}
function getAuthHeader(keyId, keySecret) {
  const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return `Basic ${token}`;
}
var RAZORPAY_API_BASE = "https://api.razorpay.com/v1";
async function createRazorpaySubscription(params) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured in your environment."
    );
  }
  if (!params.planId) {
    throw new Error("Razorpay Plan ID is missing.");
  }
  const payload = {
    plan_id: params.planId,
    total_count: params.totalCount || 60,
    quantity: 1,
    customer_notify: params.customerNotify !== void 0 ? params.customerNotify : 1
  };
  if (params.startAtUnix) {
    payload.start_at = params.startAtUnix;
  }
  if (params.notes) {
    payload.notes = params.notes;
  }
  console.log("[Razorpay Subscriptions] Outgoing create request:", {
    plan_id: payload.plan_id,
    total_count: payload.total_count,
    start_at: payload.start_at
  });
  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: getAuthHeader(keyId, keySecret)
    },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    console.error("[Razorpay Subscription Create Failed]", {
      httpStatus: response.status,
      statusText: response.statusText,
      error: data?.error
    });
    const errorMsg = data?.error?.description || `Razorpay error: ${response.statusText}`;
    throw new Error(errorMsg);
  }
  console.log("[Razorpay Subscription Created Successfully]", {
    id: data.id,
    plan_id: data.plan_id,
    status: data.status
  });
  return data;
}
async function cancelRazorpaySubscription(subscriptionId, cancelAtCycleEnd = true) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay API keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.");
  }
  const payload = {
    cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0
  };
  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${subscriptionId}/cancel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: getAuthHeader(keyId, keySecret)
    },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    const errorMsg = data?.error?.description || `Failed to cancel subscription: ${response.statusText}`;
    throw new Error(errorMsg);
  }
  return data;
}
async function getRazorpaySubscription(subscriptionId) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay API keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.");
  }
  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${subscriptionId}`, {
    method: "GET",
    headers: {
      Authorization: getAuthHeader(keyId, keySecret)
    }
  });
  const data = await response.json();
  if (!response.ok) {
    const errorMsg = data?.error?.description || `Failed to retrieve subscription: ${response.statusText}`;
    throw new Error(errorMsg);
  }
  return data;
}
function timingSafeHexCompare(a, b) {
  if (!a || !b || typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length === 0 || bufB.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
function verifySubscriptionPaymentSignature(params) {
  const { keySecret } = getRazorpayConfig();
  if (!keySecret) {
    console.error("[DealGuard Security] RAZORPAY_KEY_SECRET is missing. Cannot verify subscription signature.");
    return false;
  }
  if (!params.paymentId || !params.subscriptionId || !params.signature) {
    return false;
  }
  const payload = `${params.paymentId}|${params.subscriptionId}`;
  const expectedSignature = crypto.createHmac("sha256", keySecret).update(payload).digest("hex");
  const isValid = timingSafeHexCompare(expectedSignature, params.signature);
  if (!isValid) {
    console.warn("[DealGuard Security] Subscription signature verification failed (mismatch).");
  }
  return isValid;
}
function verifyWebhookSignature(rawBody, receivedSignature) {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) {
    console.error("[DealGuard Security] RAZORPAY_WEBHOOK_SECRET is missing. Webhook signature validation aborted.");
    return false;
  }
  if (!rawBody || !receivedSignature) {
    return false;
  }
  const expectedSignature = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const isValid = timingSafeHexCompare(expectedSignature, receivedSignature);
  if (!isValid) {
    console.warn("[DealGuard Security] Webhook signature verification failed (mismatch).");
  }
  return isValid;
}
async function createPlan(params) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay API keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.");
  }
  const payload = {
    period: params.period,
    interval: 1,
    item: {
      name: params.name,
      amount: params.amountInPaise,
      currency: "INR",
      description: params.description || `${params.name} subscription plan`
    }
  };
  const response = await fetch(`${RAZORPAY_API_BASE}/plans`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: getAuthHeader(keyId, keySecret)
    },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    const errorMsg = data?.error?.description || `Failed to create plan: ${response.statusText}`;
    throw new Error(errorMsg);
  }
  return data;
}
async function createMonthlyPlan(name = "DealGuard Pro (Monthly)", amountInPaise = 39900) {
  return createPlan({ name, amountInPaise, period: "monthly" });
}
async function createYearlyPlan(name = "DealGuard Pro (Yearly)", amountInPaise = 359900) {
  return createPlan({ name, amountInPaise, period: "yearly" });
}

export {
  getRazorpayConfig,
  getPlanDetailsForCycle,
  createRazorpaySubscription,
  cancelRazorpaySubscription,
  getRazorpaySubscription,
  verifySubscriptionPaymentSignature,
  verifyWebhookSignature,
  createMonthlyPlan,
  createYearlyPlan
};
