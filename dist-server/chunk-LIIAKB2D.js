import {
  cancelRazorpaySubscription,
  createRazorpaySubscription,
  getPlanDetailsForCycle,
  getRazorpayConfig,
  getRazorpaySubscription,
  verifySubscriptionPaymentSignature,
  verifyWebhookSignature
} from "./chunk-5HBBLWN6.js";
import {
  isSupabaseConfigured,
  supabaseAdmin
} from "./chunk-XU7JEELR.js";

// src/server/subscriptionService.ts
import fs from "fs";
import path from "path";
var DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), ".data");
var STORE_FILE = path.join(DATA_DIR, "subscriptions.json");
function loadPersistentStore() {
  const store = /* @__PURE__ */ new Map();
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const data = JSON.parse(raw);
      if (typeof data === "object" && data !== null) {
        for (const [userId, sub] of Object.entries(data)) {
          store.set(userId, sub);
        }
      }
    }
  } catch (err) {
    console.warn("[DealGuard] Could not load subscription store from disk:", err);
  }
  return store;
}
var serverSubscriptionStore = loadPersistentStore();
function persistSubscription(userId, sub) {
  serverSubscriptionStore.set(userId, sub);
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj = {};
    for (const [k, v] of serverSubscriptionStore.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2), "utf8");
  } catch (err) {
    console.warn("[DealGuard] Could not persist subscription store to disk:", err);
  }
}
async function getSubscriptionStatus(userId) {
  const defaultResponse = {
    status: "NO_SUBSCRIPTION",
    rawStatus: null,
    isPremium: false,
    trialEnd: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    subscriptionId: null,
    planName: "DealGuard Pro",
    amount: 399,
    hasUsedTrial: false
  };
  if (!userId) return defaultResponse;
  const cached = serverSubscriptionStore.get(userId);
  if (cached) {
    const cachedPeriodEnd = cached.currentPeriodEnd ? new Date(cached.currentPeriodEnd).getTime() : null;
    const cachedTrialEnd = cached.trialEnd ? new Date(cached.trialEnd).getTime() : null;
    const effectiveEnd = cachedPeriodEnd || cachedTrialEnd;
    if (cached.status === "TRIALING" && cachedTrialEnd && Date.now() >= cachedTrialEnd) {
      const expiredState = {
        ...cached,
        status: "EXPIRED",
        rawStatus: "expired",
        isPremium: false,
        hasUsedTrial: true
      };
      persistSubscription(userId, expiredState);
      return expiredState;
    }
    if (cached.status === "CANCELLED") {
      if (cached.cancelAtPeriodEnd && effectiveEnd && Date.now() < effectiveEnd) {
        return {
          ...cached,
          isPremium: true
        };
      }
      return {
        ...cached,
        isPremium: false
      };
    }
    if (cached.status === "ACTIVE" && cached.cancelAtPeriodEnd && cachedPeriodEnd && Date.now() >= cachedPeriodEnd) {
      const expiredState = {
        ...cached,
        status: "EXPIRED",
        rawStatus: "expired",
        isPremium: false,
        hasUsedTrial: true
      };
      persistSubscription(userId, expiredState);
      return expiredState;
    }
    if (cached.isPremium) {
      if (!effectiveEnd || effectiveEnd > Date.now()) {
        return cached;
      }
    }
  }
  if (!isSupabaseConfigured) {
    return cached || defaultResponse;
  }
  try {
    let hasUsedTrial = false;
    try {
      const { data: profile } = await supabaseAdmin.from("profiles").select("has_used_trial").eq("user_id", userId).maybeSingle();
      hasUsedTrial = Boolean(profile?.has_used_trial);
    } catch {
    }
    const { data: sub, error } = await supabaseAdmin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
    if (error || !sub) {
      if (cached && cached.isPremium) {
        return cached;
      }
      return {
        ...defaultResponse,
        hasUsedTrial: hasUsedTrial || Boolean(cached?.hasUsedTrial)
      };
    }
    const subscription = sub;
    const now = /* @__PURE__ */ new Date();
    const trialEnd = subscription.trial_end ? new Date(subscription.trial_end) : null;
    const periodEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : null;
    let computedState = "NO_SUBSCRIPTION";
    let isPremium = false;
    switch (subscription.status) {
      case "trialing":
      case "authenticated":
        if (trialEnd && now < trialEnd) {
          computedState = "TRIALING";
          isPremium = true;
        } else {
          computedState = "EXPIRED";
          isPremium = false;
        }
        break;
      case "active":
        computedState = "ACTIVE";
        isPremium = true;
        if (subscription.cancel_at_period_end) {
          if (periodEnd && now > periodEnd) {
            computedState = "CANCELLED";
            isPremium = false;
          }
        }
        break;
      case "pending":
      case "past_due":
        computedState = "PAST_DUE";
        isPremium = false;
        break;
      case "halted":
        computedState = "PAST_DUE";
        isPremium = false;
        break;
      case "cancelled":
        computedState = "CANCELLED";
        if (subscription.cancel_at_period_end) {
          const effectiveEnd = periodEnd || trialEnd;
          if (effectiveEnd && now < effectiveEnd) {
            isPremium = true;
          } else {
            isPremium = false;
          }
        } else {
          isPremium = false;
        }
        break;
      case "completed":
      case "expired":
        computedState = "EXPIRED";
        isPremium = false;
        break;
      case "created":
      default:
        computedState = "NO_SUBSCRIPTION";
        isPremium = false;
        break;
    }
    const result = {
      status: computedState,
      rawStatus: subscription.status,
      isPremium,
      trialEnd: subscription.trial_end,
      currentPeriodEnd: subscription.current_period_end,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
      subscriptionId: subscription.razorpay_subscription_id,
      planName: "DealGuard Pro",
      amount: 399,
      hasUsedTrial: hasUsedTrial || Boolean(subscription.trial_start) || Boolean(subscription.trial_end) || computedState === "TRIALING" || computedState === "ACTIVE" || computedState === "EXPIRED"
    };
    persistSubscription(userId, result);
    return result;
  } catch (err) {
    console.error("Error in getSubscriptionStatus:", err);
    return defaultResponse;
  }
}
async function activateCardlessTrial(userId, userEmail) {
  if (!userId) {
    throw new Error("User authentication required.");
  }
  const cachedUserSub = serverSubscriptionStore.get(userId);
  if (cachedUserSub?.isPremium && cachedUserSub.status === "ACTIVE") {
    return {
      success: true,
      alreadyActive: true,
      subscription: cachedUserSub
    };
  }
  if (cachedUserSub?.isPremium && cachedUserSub.status === "TRIALING") {
    const trialEndMs = cachedUserSub.trialEnd ? new Date(cachedUserSub.trialEnd).getTime() : 0;
    if (trialEndMs > Date.now()) {
      return {
        success: true,
        alreadyActive: true,
        subscription: cachedUserSub
      };
    }
  }
  if (cachedUserSub?.hasUsedTrial && !cachedUserSub.isPremium) {
    throw new Error("A 7-day free trial has already been used for this account.");
  }
  if (isSupabaseConfigured) {
    try {
      const { data: existingSub } = await supabaseAdmin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
      if (existingSub) {
        const nowMs = Date.now();
        const trialEndMs = existingSub.trial_end ? new Date(existingSub.trial_end).getTime() : 0;
        const periodEndMs = existingSub.current_period_end ? new Date(existingSub.current_period_end).getTime() : 0;
        if (existingSub.status === "active" && (!existingSub.cancel_at_period_end || periodEndMs > nowMs)) {
          const currentStatus = await getSubscriptionStatus(userId);
          return {
            success: true,
            alreadyActive: true,
            subscription: currentStatus
          };
        }
        if (["trialing", "authenticated"].includes(existingSub.status) && trialEndMs > nowMs) {
          const currentStatus = await getSubscriptionStatus(userId);
          return {
            success: true,
            alreadyActive: true,
            subscription: currentStatus
          };
        }
        if (existingSub.trial_start || existingSub.trial_end || existingSub.status === "trialing") {
          throw new Error("A 7-day free trial has already been used for this account.");
        }
      }
      const { data: profile } = await supabaseAdmin.from("profiles").select("has_used_trial").eq("user_id", userId).maybeSingle();
      if (profile?.has_used_trial) {
        throw new Error("A 7-day free trial has already been used for this account.");
      }
    } catch (dbCheckErr) {
      if (dbCheckErr.message?.includes("already")) {
        throw dbCheckErr;
      }
      console.warn("Supabase trial check notice:", dbCheckErr?.message);
    }
  }
  const now = /* @__PURE__ */ new Date();
  const trialStart = now.toISOString();
  const trialDurationMs = 7 * 24 * 60 * 60 * 1e3;
  const trialEnd = new Date(now.getTime() + trialDurationMs).toISOString();
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from("subscriptions").upsert(
        {
          user_id: userId,
          razorpay_subscription_id: null,
          razorpay_plan_id: null,
          status: "trialing",
          trial_start: trialStart,
          trial_end: trialEnd,
          cancel_at_period_end: false,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "user_id" }
      );
    } catch (dbErr) {
      console.warn("[DealGuard DB Warning] Could not save cardless trial to DB:", dbErr);
    }
    try {
      await supabaseAdmin.from("profiles").update({ has_used_trial: true }).eq("user_id", userId);
    } catch (profErr) {
      console.warn("Could not update profiles.has_used_trial:", profErr);
    }
  }
  const verifiedState = {
    status: "TRIALING",
    rawStatus: "trialing",
    isPremium: true,
    trialEnd,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    subscriptionId: null,
    planName: "DealGuard Pro (7-Day Trial)",
    amount: 399,
    hasUsedTrial: true
  };
  persistSubscription(userId, verifiedState);
  return {
    success: true,
    subscription: verifiedState
  };
}
async function createPaidSubscription(userId, userEmail, billingCycle = "monthly") {
  if (!userId) {
    throw new Error("User authentication required.");
  }
  const cycle = billingCycle === "yearly" ? "yearly" : "monthly";
  const planInfo = getPlanDetailsForCycle(cycle);
  const rzpConfig = getRazorpayConfig();
  const rzpSubscription = await createRazorpaySubscription({
    planId: planInfo.planId,
    totalCount: planInfo.totalCount,
    notes: {
      user_id: userId,
      email: userEmail,
      plan_cycle: cycle,
      upgrade: "true"
    }
  });
  const periodStart = (/* @__PURE__ */ new Date()).toISOString();
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from("subscriptions").upsert(
        {
          user_id: userId,
          razorpay_subscription_id: rzpSubscription.id,
          razorpay_plan_id: rzpSubscription.plan_id,
          status: "created",
          current_period_start: periodStart,
          cancel_at_period_end: false,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "user_id" }
      );
    } catch (dbErr) {
      console.warn("[DealGuard DB Warning] Could not save initial paid subscription state to DB:", dbErr);
    }
  }
  return {
    subscriptionId: rzpSubscription.id,
    keyId: rzpConfig.keyId,
    amount: planInfo.amount,
    currency: planInfo.currency,
    planName: planInfo.planName,
    billingCycle: cycle
  };
}
async function startSubscriptionTrial(userId, userEmail, billingCycle = "monthly") {
  if (!userId) {
    throw new Error("User authentication required.");
  }
  let hasUsedTrial = false;
  const cached = serverSubscriptionStore.get(userId);
  if (cached?.hasUsedTrial) {
    hasUsedTrial = true;
  }
  if (!hasUsedTrial && isSupabaseConfigured) {
    try {
      const { data: profile } = await supabaseAdmin.from("profiles").select("has_used_trial").eq("user_id", userId).maybeSingle();
      hasUsedTrial = Boolean(profile?.has_used_trial);
      if (!hasUsedTrial) {
        const { data: existingSub } = await supabaseAdmin.from("subscriptions").select("trial_start, trial_end").eq("user_id", userId).maybeSingle();
        if (existingSub?.trial_start || existingSub?.trial_end) {
          hasUsedTrial = true;
        }
      }
    } catch {
    }
  }
  if (!hasUsedTrial) {
    return activateCardlessTrial(userId, userEmail);
  }
  return createPaidSubscription(userId, userEmail, billingCycle);
}
async function verifySubscriptionAuthorization(params) {
  const { userId, paymentId, subscriptionId, signature } = params;
  if (!paymentId || !subscriptionId || !signature) {
    throw new Error("Missing payment or subscription verification parameters.");
  }
  const isValid = verifySubscriptionPaymentSignature({ paymentId, subscriptionId, signature });
  if (!isValid) {
    throw new Error("Invalid Razorpay signature. Authorization verification failed.");
  }
  let rzpSub = null;
  try {
    rzpSub = await getRazorpaySubscription(subscriptionId);
  } catch (apiErr) {
    console.warn(
      `[Razorpay API Notice] Could not fetch real-time subscription details for ${subscriptionId}: ${apiErr?.message}. Proceeding with verified cryptographic authorization signature.`
    );
  }
  const rzpCfg = getRazorpayConfig();
  let planId = rzpSub?.plan_id;
  if (!planId) {
    try {
      const { data: existingDbSub } = await supabaseAdmin.from("subscriptions").select("razorpay_plan_id").eq("user_id", userId).maybeSingle();
      planId = existingDbSub?.razorpay_plan_id || rzpCfg.monthlyPlanId;
    } catch {
      planId = rzpCfg.monthlyPlanId;
    }
  }
  const isYearly = planId === rzpCfg.yearlyPlanId;
  const currentPeriodStart = (/* @__PURE__ */ new Date()).toISOString();
  const currentPeriodEnd = rzpSub?.current_end ? new Date(rzpSub.current_end * 1e3).toISOString() : new Date(Date.now() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1e3).toISOString();
  if (isSupabaseConfigured) {
    try {
      const { error: updateError } = await supabaseAdmin.from("subscriptions").upsert(
        {
          user_id: userId,
          razorpay_subscription_id: subscriptionId,
          razorpay_plan_id: planId,
          status: "active",
          trial_start: null,
          trial_end: null,
          current_period_start: currentPeriodStart,
          current_period_end: currentPeriodEnd,
          cancel_at_period_end: false,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "user_id" }
      );
      if (updateError) {
        console.warn("Supabase subscriptions table update notice:", updateError.message);
      }
    } catch (dbErr) {
      console.warn("Could not write subscription to Supabase database:", dbErr);
    }
    try {
      await supabaseAdmin.from("profiles").update({ has_used_trial: true }).eq("user_id", userId);
    } catch (profErr) {
      console.warn("Could not update profiles.has_used_trial:", profErr);
    }
  }
  const verifiedState = {
    status: "ACTIVE",
    rawStatus: "active",
    isPremium: true,
    trialEnd: null,
    currentPeriodEnd,
    cancelAtPeriodEnd: false,
    subscriptionId,
    planName: isYearly ? "DealGuard Pro (Yearly)" : "DealGuard Pro",
    amount: isYearly ? 3599 : 399,
    hasUsedTrial: true
  };
  persistSubscription(userId, verifiedState);
  return {
    success: true,
    ...verifiedState,
    subscription: verifiedState
  };
}
async function cancelSubscription(userId) {
  if (!userId) {
    throw new Error("User authentication required.");
  }
  let sub = null;
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseAdmin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
      if (!error && data) {
        sub = data;
      }
    } catch (err) {
      console.warn("[DealGuard] Failed to fetch subscription from Supabase:", err);
    }
  }
  const cached = serverSubscriptionStore.get(userId);
  if (!sub && !cached) {
    throw new Error("No active subscription found to cancel.");
  }
  const activeSub = sub || {
    status: cached?.rawStatus || (cached?.status === "TRIALING" ? "trialing" : "active"),
    razorpay_subscription_id: cached?.subscriptionId,
    trial_end: cached?.trialEnd,
    current_period_end: cached?.currentPeriodEnd,
    plan_name: cached?.planName,
    amount: cached?.amount
  };
  const isTrial = activeSub.status === "trialing" || activeSub.status === "authenticated";
  const subId = activeSub.razorpay_subscription_id || cached?.subscriptionId;
  if (subId) {
    try {
      await cancelRazorpaySubscription(subId, !isTrial);
    } catch (rzpErr) {
      console.warn("[DealGuard] Razorpay cancel notice (may already be cancelled):", rzpErr?.message);
    }
  }
  const newStatus = isTrial ? "trialing" : activeSub.status;
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from("subscriptions").update({
        cancel_at_period_end: true,
        status: newStatus,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      }).eq("user_id", userId);
    } catch (dbErr) {
      console.warn("[DealGuard] Supabase update notice:", dbErr?.message);
    }
  }
  const trialEnd = activeSub.trial_end || cached?.trialEnd || null;
  const currentPeriodEnd = activeSub.current_period_end || cached?.currentPeriodEnd || null;
  const effectiveEnd = currentPeriodEnd || trialEnd;
  const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > Date.now() : true;
  const updatedState = {
    status: isTrial ? "TRIALING" : "ACTIVE",
    rawStatus: newStatus,
    isPremium: isStillWithinPeriod,
    trialEnd,
    currentPeriodEnd,
    cancelAtPeriodEnd: true,
    subscriptionId: subId || null,
    planName: activeSub.plan_name || "DealGuard Pro",
    amount: activeSub.amount ? Number(activeSub.amount) : 399,
    hasUsedTrial: true
  };
  persistSubscription(userId, updatedState);
  return {
    success: true,
    status: newStatus,
    cancelAtPeriodEnd: true,
    isTrialCancelled: isTrial,
    subscription: updatedState
  };
}
async function processRazorpayWebhook(params) {
  const { rawBody, signature, eventId, payload } = params;
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    throw new Error("Invalid Razorpay webhook signature.");
  }
  const rzpEvent = payload.event;
  const subEntity = payload.payload?.subscription?.entity;
  const paymentEntity = payload.payload?.payment?.entity;
  const effectiveEventId = eventId || payload.id || `evt_${Date.now()}`;
  const { data: existingEvent } = await supabaseAdmin.from("subscription_webhook_events").select("id").eq("event_id", effectiveEventId).maybeSingle();
  if (existingEvent) {
    return { received: true, duplicate: true };
  }
  const subscriptionId = subEntity?.id || paymentEntity?.subscription_id;
  if (subscriptionId) {
    const { data: subRecord } = await supabaseAdmin.from("subscriptions").select("*").eq("razorpay_subscription_id", subscriptionId).maybeSingle();
    if (subRecord) {
      let updatedStatus = subRecord.status;
      let currentPeriodStart = subRecord.current_period_start;
      let currentPeriodEnd = subRecord.current_period_end;
      let cancelAtPeriodEnd = subRecord.cancel_at_period_end;
      if (subEntity?.current_start) {
        currentPeriodStart = new Date(subEntity.current_start * 1e3).toISOString();
      }
      if (subEntity?.current_end) {
        currentPeriodEnd = new Date(subEntity.current_end * 1e3).toISOString();
      }
      switch (rzpEvent) {
        case "subscription.authenticated":
          updatedStatus = "trialing";
          break;
        case "subscription.activated":
          updatedStatus = "active";
          break;
        case "subscription.charged":
        case "invoice.paid":
          updatedStatus = "active";
          break;
        case "subscription.pending":
          updatedStatus = "pending";
          break;
        case "subscription.halted":
          updatedStatus = "halted";
          break;
        case "subscription.cancelled":
          updatedStatus = "cancelled";
          cancelAtPeriodEnd = true;
          break;
        case "subscription.completed":
          updatedStatus = "completed";
          break;
        case "payment.failed":
          updatedStatus = "pending";
          break;
      }
      await supabaseAdmin.from("subscriptions").update({
        status: updatedStatus,
        current_period_start: currentPeriodStart,
        current_period_end: currentPeriodEnd,
        cancel_at_period_end: cancelAtPeriodEnd,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      }).eq("razorpay_subscription_id", subscriptionId);
      if (subRecord.user_id) {
        const effectiveEnd = currentPeriodEnd || subRecord.trial_end;
        const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > Date.now() : true;
        let isPermitted = false;
        if (updatedStatus === "trialing" || updatedStatus === "active") {
          isPermitted = true;
        } else if (updatedStatus === "cancelled" && cancelAtPeriodEnd) {
          isPermitted = isStillWithinPeriod;
        }
        const webhookUpdatedState = {
          status: updatedStatus.toUpperCase(),
          rawStatus: updatedStatus,
          isPremium: isPermitted,
          trialEnd: subRecord.trial_end,
          currentPeriodEnd,
          cancelAtPeriodEnd: Boolean(cancelAtPeriodEnd),
          subscriptionId,
          planName: subRecord.plan_name || "DealGuard Pro",
          amount: subRecord.amount ? Number(subRecord.amount) : 399,
          hasUsedTrial: true
        };
        persistSubscription(subRecord.user_id, webhookUpdatedState);
      }
    }
  }
  await supabaseAdmin.from("subscription_webhook_events").insert({
    event_id: effectiveEventId,
    event_type: rzpEvent,
    subscription_id: subscriptionId || null,
    payload,
    processed_at: (/* @__PURE__ */ new Date()).toISOString()
  });
  return { received: true, event: rzpEvent };
}

export {
  getSubscriptionStatus,
  activateCardlessTrial,
  createPaidSubscription,
  startSubscriptionTrial,
  verifySubscriptionAuthorization,
  cancelSubscription,
  processRazorpayWebhook
};
