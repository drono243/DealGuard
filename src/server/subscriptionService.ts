import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { supabaseAdmin, isSupabaseConfigured } from './supabaseAdmin.js';
import {
  createRazorpaySubscription,
  cancelRazorpaySubscription,
  getRazorpaySubscription,
  verifySubscriptionPaymentSignature,
  verifyWebhookSignature,
  getRazorpayConfig,
  getPlanDetailsForCycle,
  RazorpaySubscriptionResponse,
} from './razorpayClient.js';
import type { SubscriptionAccessState, SubscriptionStatusResponse, DbSubscription } from '../types.js';

// Local disk persistence for verified subscriptions
// Ensures uninterrupted entitlement across server reloads, container restarts, or Supabase migration lag
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'subscriptions.json');

function loadPersistentStore(): Map<string, SubscriptionStatusResponse> {
  const store = new Map<string, SubscriptionStatusResponse>();
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const data = JSON.parse(raw);
      if (typeof data === 'object' && data !== null) {
        for (const [userId, sub] of Object.entries(data)) {
          store.set(userId, sub as SubscriptionStatusResponse);
        }
      }
    }
  } catch (err) {
    console.warn('[DealGuard] Could not load subscription store from disk:', err);
  }
  return store;
}

const serverSubscriptionStore = loadPersistentStore();

export function persistSubscription(userId: string, sub: SubscriptionStatusResponse) {
  serverSubscriptionStore.set(userId, sub);
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, SubscriptionStatusResponse> = {};
    for (const [k, v] of serverSubscriptionStore.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    console.warn('[DealGuard] Could not persist subscription store to disk:', err);
  }
}

/**
 * Server-side evaluation of subscription access rights.
 * Premium status is computed from verified database state, NOT client-side booleans.
 */
export async function getSubscriptionStatus(userId: string): Promise<SubscriptionStatusResponse> {
  const defaultResponse: SubscriptionStatusResponse = {
    status: 'NO_SUBSCRIPTION',
    rawStatus: null,
    isPremium: false,
    trialEnd: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    subscriptionId: null,
    planName: 'DealGuard Pro',
    amount: 399,
    hasUsedTrial: false,
  };

  if (!userId) return defaultResponse;

  const evaluateCached = (cached: SubscriptionStatusResponse): SubscriptionStatusResponse => {
    const cachedPeriodEnd = cached.currentPeriodEnd ? new Date(cached.currentPeriodEnd).getTime() : null;
    const cachedTrialEnd = cached.trialEnd ? new Date(cached.trialEnd).getTime() : null;
    const effectiveEnd = cachedPeriodEnd || cachedTrialEnd;

    if (cached.status === 'TRIALING' && cachedTrialEnd && Date.now() >= cachedTrialEnd) {
      const expiredState: SubscriptionStatusResponse = {
        ...cached,
        status: 'EXPIRED',
        rawStatus: 'expired',
        isPremium: false,
        hasUsedTrial: true,
      };
      persistSubscription(userId, expiredState);
      return expiredState;
    }

    if (cached.status === 'CANCELLED') {
      if (cached.cancelAtPeriodEnd && effectiveEnd && Date.now() < effectiveEnd) {
        return { ...cached, isPremium: true };
      }
      return { ...cached, isPremium: false };
    }

    if (cached.status === 'ACTIVE' && cached.cancelAtPeriodEnd && cachedPeriodEnd && Date.now() >= cachedPeriodEnd) {
      const expiredState: SubscriptionStatusResponse = {
        ...cached,
        status: 'EXPIRED',
        rawStatus: 'expired',
        isPremium: false,
        hasUsedTrial: true,
      };
      persistSubscription(userId, expiredState);
      return expiredState;
    }

    if (cached.isPremium && (!effectiveEnd || effectiveEnd > Date.now())) {
      return cached;
    }

    return cached;
  };

  const cached = serverSubscriptionStore.get(userId);

  // Only rely on local disk/memory store as primary when Supabase is not configured (local demo mode).
  // When Supabase IS configured, query the database as the authoritative source of truth.
  if (!isSupabaseConfigured) {
    return cached ? evaluateCached(cached) : defaultResponse;
  }

  try {
    // 1. Fetch user's trial-used flag from profiles
    let hasUsedTrial = false;
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('has_used_trial')
        .eq('user_id', userId)
        .maybeSingle();

      hasUsedTrial = Boolean(profile?.has_used_trial);
    } catch {
      // profiles table might not have column yet
    }

    // 2. Fetch subscription record
    const { data: sub, error } = await supabaseAdmin
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      // Fallback to verified local cache ONLY on transient database query error
      if (cached) {
        return evaluateCached(cached);
      }
      return {
        ...defaultResponse,
        hasUsedTrial,
      };
    }

    if (!sub) {
      return {
        ...defaultResponse,
        hasUsedTrial: hasUsedTrial || Boolean(cached?.hasUsedTrial),
      };
    }

    const subscription = sub as DbSubscription;
    const now = new Date();
    const trialEnd = subscription.trial_end ? new Date(subscription.trial_end) : null;
    const periodEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : null;

    let computedState: SubscriptionAccessState = 'NO_SUBSCRIPTION';
    let isPremium = false;

    switch (subscription.status) {
      case 'trialing':
      case 'authenticated':
        if (trialEnd && now < trialEnd) {
          computedState = 'TRIALING';
          isPremium = true;
        } else {
          // Trial period has ended
          computedState = 'EXPIRED';
          isPremium = false;
        }
        break;

      case 'active':
        computedState = 'ACTIVE';
        isPremium = true;
        // If cancellation was scheduled, ensure user has access until period end
        if (subscription.cancel_at_period_end) {
          if (periodEnd && now > periodEnd) {
            computedState = 'CANCELLED';
            isPremium = false;
          }
        }
        break;

      case 'pending':
      case 'past_due':
        computedState = 'PAST_DUE';
        isPremium = false;
        break;

      case 'halted':
        computedState = 'PAST_DUE';
        isPremium = false;
        break;

      case 'cancelled':
        computedState = 'CANCELLED';
        // Allow access until period end (paid currentPeriodEnd or 7-day trialEnd) if cancel_at_period_end is set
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

      case 'completed':
      case 'expired':
        computedState = 'EXPIRED';
        isPremium = false;
        break;

      case 'created':
      default:
        computedState = 'NO_SUBSCRIPTION';
        isPremium = false;
        break;
    }

    const result: SubscriptionStatusResponse = {
      status: computedState,
      rawStatus: subscription.status,
      isPremium,
      trialEnd: subscription.trial_end,
      currentPeriodEnd: subscription.current_period_end,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
      subscriptionId: subscription.razorpay_subscription_id,
      planName: 'DealGuard Pro',
      amount: 399,
      hasUsedTrial: hasUsedTrial || Boolean(subscription.trial_start) || Boolean(subscription.trial_end) || computedState === 'TRIALING' || computedState === 'ACTIVE' || computedState === 'EXPIRED',
    };

    persistSubscription(userId, result);
    return result;
  } catch (err) {
    console.error('Error in getSubscriptionStatus:', err);
    return defaultResponse;
  }
}

/**
 * Activates an immediate cardless 7-day free trial for a new eligible user.
 * - Does NOT create a Razorpay subscription.
 * - Does NOT require payment method or card.
 * - Does NOT charge ₹5 or anything.
 * - Records 7-day trial in database and memory store.
 * - Marks profiles.has_used_trial = true to prevent trial abuse.
 */
export async function activateCardlessTrial(
  userId: string,
  userEmail?: string
): Promise<{ success: boolean; subscription: SubscriptionStatusResponse; alreadyActive?: boolean }> {
  if (!userId) {
    throw new Error('User authentication required.');
  }

  // 1. Check verified memory cache first
  const cachedUserSub = serverSubscriptionStore.get(userId);
  if (cachedUserSub?.isPremium && cachedUserSub.status === 'ACTIVE') {
    return {
      success: true,
      alreadyActive: true,
      subscription: cachedUserSub,
    };
  }
  if (cachedUserSub?.isPremium && cachedUserSub.status === 'TRIALING') {
    const trialEndMs = cachedUserSub.trialEnd ? new Date(cachedUserSub.trialEnd).getTime() : 0;
    if (trialEndMs > Date.now()) {
      return {
        success: true,
        alreadyActive: true,
        subscription: cachedUserSub,
      };
    }
  }
  if (cachedUserSub?.hasUsedTrial && !cachedUserSub.isPremium) {
    throw new Error('A 7-day free trial has already been used for this account.');
  }

  // 2. Server/database check to prevent trial abuse and guarantee idempotency
  if (isSupabaseConfigured) {
    try {
      const { data: existingSub } = await supabaseAdmin
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (existingSub) {
        const nowMs = Date.now();
        const trialEndMs = existingSub.trial_end ? new Date(existingSub.trial_end).getTime() : 0;
        const periodEndMs = existingSub.current_period_end ? new Date(existingSub.current_period_end).getTime() : 0;

        // If existing paid subscription is active, return it idempotently
        if (existingSub.status === 'active' && (!existingSub.cancel_at_period_end || periodEndMs > nowMs)) {
          const currentStatus = await getSubscriptionStatus(userId);
          return {
            success: true,
            alreadyActive: true,
            subscription: currentStatus,
          };
        }

        // If existing trial is currently active, return existing trial without extending
        if (['trialing', 'authenticated'].includes(existingSub.status) && trialEndMs > nowMs) {
          const currentStatus = await getSubscriptionStatus(userId);
          return {
            success: true,
            alreadyActive: true,
            subscription: currentStatus,
          };
        }

        // If trial was already used/expired
        if (existingSub.trial_start || existingSub.trial_end || existingSub.status === 'trialing') {
          throw new Error('A 7-day free trial has already been used for this account.');
        }
      }

      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('has_used_trial')
        .eq('user_id', userId)
        .maybeSingle();

      if (profile?.has_used_trial) {
        throw new Error('A 7-day free trial has already been used for this account.');
      }
    } catch (dbCheckErr: any) {
      if (dbCheckErr.message?.includes('already')) {
        throw dbCheckErr;
      }
      console.warn('Supabase trial check notice:', dbCheckErr?.message);
    }
  }

  // 3. Compute 7-day trial timestamps
  const now = new Date();
  const trialStart = now.toISOString();
  const trialDurationMs = 7 * 24 * 60 * 60 * 1000;
  const trialEnd = new Date(now.getTime() + trialDurationMs).toISOString();

  // 4. Save trial record in Supabase (with NULL razorpay_subscription_id - no fake IDs!)
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from('subscriptions').upsert(
        {
          user_id: userId,
          razorpay_subscription_id: null,
          razorpay_plan_id: null,
          status: 'trialing',
          trial_start: trialStart,
          trial_end: trialEnd,
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch (dbErr) {
      console.warn('[DealGuard DB Warning] Could not save cardless trial to DB:', dbErr);
    }

    // Mark trial as used on user profile so it cannot be reset by logging out
    try {
      await supabaseAdmin
        .from('profiles')
        .update({ has_used_trial: true })
        .eq('user_id', userId);
    } catch (profErr) {
      console.warn('Could not update profiles.has_used_trial:', profErr);
    }
  }

  // 5. Build verified state and record in memory & disk store
  const verifiedState: SubscriptionStatusResponse = {
    status: 'TRIALING',
    rawStatus: 'trialing',
    isPremium: true,
    trialEnd,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    subscriptionId: null,
    planName: 'DealGuard Pro (7-Day Trial)',
    amount: 399,
    hasUsedTrial: true,
  };

  persistSubscription(userId, verifiedState);

  return {
    success: true,
    subscription: verifiedState,
  };
}

/**
 * Creates a paid Razorpay subscription for upgrading (monthly ₹399 or yearly ₹3,599).
 * Starts immediately upon payment without deferring for a trial.
 */
export async function createPaidSubscription(
  userId: string,
  userEmail: string,
  billingCycle: 'monthly' | 'yearly' = 'monthly'
) {
  if (!userId) {
    throw new Error('User authentication required.');
  }

  const cycle: 'monthly' | 'yearly' = billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const planInfo = getPlanDetailsForCycle(cycle);

  const rzpConfig = getRazorpayConfig();
  // Create subscription in Razorpay without startAtUnix so it starts immediately
  const rzpSubscription = await createRazorpaySubscription({
    planId: planInfo.planId,
    totalCount: planInfo.totalCount,
    notes: {
      user_id: userId,
      email: userEmail,
      plan_cycle: cycle,
      upgrade: 'true',
    },
  });

  const periodStart = new Date().toISOString();

  // Save initial record into Supabase
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin.from('subscriptions').upsert(
        {
          user_id: userId,
          razorpay_subscription_id: rzpSubscription.id,
          razorpay_plan_id: rzpSubscription.plan_id,
          status: 'created',
          current_period_start: periodStart,
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch (dbErr) {
      console.warn('[DealGuard DB Warning] Could not save initial paid subscription state to DB:', dbErr);
    }
  }

  return {
    subscriptionId: rzpSubscription.id,
    keyId: rzpConfig.keyId,
    amount: planInfo.amount,
    currency: planInfo.currency,
    planName: planInfo.planName,
    billingCycle: cycle,
  };
}

/**
 * Initiates subscription or trial based on user eligibility.
 * For new users: activates the cardless 7-day trial.
 * For users who already used their trial: initiates a paid Razorpay subscription checkout.
 */
export async function startSubscriptionTrial(
  userId: string,
  userEmail: string,
  billingCycle: 'monthly' | 'yearly' = 'monthly'
) {
  if (!userId) {
    throw new Error('User authentication required.');
  }

  // Check if user has already used trial
  let hasUsedTrial = false;
  const cached = serverSubscriptionStore.get(userId);
  if (cached?.hasUsedTrial) {
    hasUsedTrial = true;
  }

  if (!hasUsedTrial && isSupabaseConfigured) {
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('has_used_trial')
        .eq('user_id', userId)
        .maybeSingle();

      hasUsedTrial = Boolean(profile?.has_used_trial);

      if (!hasUsedTrial) {
        const { data: existingSub } = await supabaseAdmin
          .from('subscriptions')
          .select('trial_start, trial_end')
          .eq('user_id', userId)
          .maybeSingle();
        if (existingSub?.trial_start || existingSub?.trial_end) {
          hasUsedTrial = true;
        }
      }
    } catch {}
  }

  if (!hasUsedTrial) {
    // Brand new user: activate cardless trial immediately!
    return activateCardlessTrial(userId, userEmail);
  }

  // Already used trial: create paid subscription
  return createPaidSubscription(userId, userEmail, billingCycle);
}

/**
 * Verifies the client payment signature and transitions subscription to ACTIVE.
 */
export async function verifySubscriptionAuthorization(params: {
  userId: string;
  paymentId: string;
  subscriptionId: string;
  signature: string;
}) {
  const { userId, paymentId, subscriptionId, signature } = params;

  if (!paymentId || !subscriptionId || !signature) {
    throw new Error('Missing payment or subscription verification parameters.');
  }

  // 1. Verify Razorpay cryptographic signature (authenticity guarantee)
  const isValid = verifySubscriptionPaymentSignature({ paymentId, subscriptionId, signature });
  if (!isValid) {
    throw new Error('Invalid Razorpay signature. Authorization verification failed.');
  }

  // 2. Verify subscription ownership in Supabase before activating (prevents cross-account replay)
  if (isSupabaseConfigured) {
    try {
      const { data: existingByRzpId } = await supabaseAdmin
        .from('subscriptions')
        .select('user_id')
        .eq('razorpay_subscription_id', subscriptionId)
        .maybeSingle();

      if (existingByRzpId && existingByRzpId.user_id !== userId) {
        throw new Error('Subscription ownership mismatch. This payment belongs to another account.');
      }
    } catch (ownErr: any) {
      if (ownErr?.message?.includes('ownership mismatch')) {
        throw ownErr;
      }
    }
  }

  // 3. Fetch fresh status from Razorpay API safely (non-blocking if API times out or lags)
  let rzpSub: RazorpaySubscriptionResponse | null = null;
  try {
    rzpSub = await getRazorpaySubscription(subscriptionId);
  } catch (apiErr: any) {
    console.warn(
      `[Razorpay API Notice] Could not fetch real-time subscription details for ${subscriptionId}: ${apiErr?.message}. Proceeding with verified cryptographic authorization signature.`
    );
  }

  if (rzpSub?.notes?.user_id && rzpSub.notes.user_id !== userId) {
    throw new Error('Subscription ownership mismatch. Payment notes do not match the authenticated account.');
  }

  if (rzpSub?.status && ['cancelled', 'halted', 'expired', 'completed'].includes(rzpSub.status)) {
    throw new Error(`Subscription is no longer active (status: ${rzpSub.status}).`);
  }

  // 4. Determine timestamps & plan
  const rzpCfg = getRazorpayConfig();
  let planId = rzpSub?.plan_id;
  if (!planId) {
    try {
      const { data: existingDbSub } = await supabaseAdmin
        .from('subscriptions')
        .select('razorpay_plan_id')
        .eq('user_id', userId)
        .maybeSingle();
      planId = existingDbSub?.razorpay_plan_id || rzpCfg.monthlyPlanId;
    } catch {
      planId = rzpCfg.monthlyPlanId;
    }
  }

  const isYearly = planId === rzpCfg.yearlyPlanId;
  const currentPeriodStart = new Date().toISOString();
  const currentPeriodEnd = rzpSub?.current_end
    ? new Date(rzpSub.current_end * 1000).toISOString()
    : new Date(Date.now() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();

  // 4. Update Supabase subscriptions table to ACTIVE
  if (isSupabaseConfigured) {
    try {
      const { error: updateError } = await supabaseAdmin.from('subscriptions').upsert(
        {
          user_id: userId,
          razorpay_subscription_id: subscriptionId,
          razorpay_plan_id: planId,
          status: 'active',
          trial_start: null,
          trial_end: null,
          current_period_start: currentPeriodStart,
          current_period_end: currentPeriodEnd,
          cancel_at_period_end: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (updateError) {
        console.warn('Supabase subscriptions table update notice:', updateError.message);
      }
    } catch (dbErr) {
      console.warn('Could not write subscription to Supabase database:', dbErr);
    }

    // Mark trial as used on user profile
    try {
      await supabaseAdmin
        .from('profiles')
        .update({ has_used_trial: true })
        .eq('user_id', userId);
    } catch (profErr) {
      console.warn('Could not update profiles.has_used_trial:', profErr);
    }
  }

  // 5. Build verified state and record in server memory cache and disk store
  const verifiedState: SubscriptionStatusResponse = {
    status: 'ACTIVE',
    rawStatus: 'active',
    isPremium: true,
    trialEnd: null,
    currentPeriodEnd,
    cancelAtPeriodEnd: false,
    subscriptionId,
    planName: isYearly ? 'DealGuard Pro (Yearly)' : 'DealGuard Pro',
    amount: isYearly ? 3599 : 399,
    hasUsedTrial: true,
  };

  persistSubscription(userId, verifiedState);

  return {
    success: true,
    ...verifiedState,
    subscription: verifiedState,
  };
}

/**
 * Cancels a subscription through the Razorpay API and syncs with Supabase.
 */
export async function cancelSubscription(userId: string) {
  if (!userId) {
    throw new Error('User authentication required.');
  }

  let sub: any = null;
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabaseAdmin
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (!error && data) {
        sub = data;
      }
    } catch (err) {
      console.warn('[DealGuard] Failed to fetch subscription from Supabase:', err);
    }
  }

  const cached = serverSubscriptionStore.get(userId);

  if (!sub && !cached) {
    throw new Error('No active subscription found to cancel.');
  }

  const activeSub = sub || {
    status: cached?.rawStatus || (cached?.status === 'TRIALING' ? 'trialing' : 'active'),
    razorpay_subscription_id: cached?.subscriptionId,
    trial_end: cached?.trialEnd,
    current_period_end: cached?.currentPeriodEnd,
    plan_name: cached?.planName,
    amount: cached?.amount,
  };

  const isTrial = activeSub.status === 'trialing' || activeSub.status === 'authenticated';
  const subId = activeSub.razorpay_subscription_id || cached?.subscriptionId;

  // 1. Call Razorpay API to cancel subscription mandate
  if (subId) {
    try {
      // In Razorpay:
      // - If already paid/active, cancel_at_cycle_end: 1 ensures it cancels at end of current paid cycle.
      // - If in trial, cancel_at_cycle_end: 0 cancels the future mandate immediately so day 7 is never charged.
      // In BOTH cases, DealGuard gives the user access until period end (trial_end or current_period_end).
      await cancelRazorpaySubscription(subId, !isTrial);
    } catch (rzpErr: any) {
      console.warn('[DealGuard] Razorpay cancel notice (may already be cancelled):', rzpErr?.message);
    }
  }

  // 2. Update Supabase
  // For both trial and active subscriptions, mark cancel_at_period_end: true while preserving active/trialing status
  // until the period actually expires!
  const newStatus = isTrial ? 'trialing' : activeSub.status;
  if (isSupabaseConfigured) {
    try {
      await supabaseAdmin
        .from('subscriptions')
        .update({
          cancel_at_period_end: true,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId);
    } catch (dbErr: any) {
      console.warn('[DealGuard] Supabase update notice:', dbErr?.message);
    }
  }

  // 3. Determine if still within period end
  const trialEnd = activeSub.trial_end || cached?.trialEnd || null;
  const currentPeriodEnd = activeSub.current_period_end || cached?.currentPeriodEnd || null;
  const effectiveEnd = currentPeriodEnd || trialEnd;
  const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > Date.now() : true;

  // 4. Update memory store and disk with cancelled subscription status
  const updatedState: SubscriptionStatusResponse = {
    status: isTrial ? 'TRIALING' : 'ACTIVE',
    rawStatus: newStatus,
    isPremium: isStillWithinPeriod,
    trialEnd: trialEnd,
    currentPeriodEnd: currentPeriodEnd,
    cancelAtPeriodEnd: true,
    subscriptionId: subId || null,
    planName: activeSub.plan_name || 'DealGuard Pro',
    amount: activeSub.amount ? Number(activeSub.amount) : 399,
    hasUsedTrial: true,
  };
  persistSubscription(userId, updatedState);

  return {
    success: true,
    status: newStatus,
    cancelAtPeriodEnd: true,
    isTrialCancelled: isTrial,
    subscription: updatedState,
  };
}

/**
 * Handles incoming Razorpay Webhook notifications with signature verification and idempotency.
 */
export async function processRazorpayWebhook(params: {
  rawBody: string | Buffer;
  signature: string;
  eventId?: string;
  payload: any;
}) {
  const { rawBody, signature, eventId, payload } = params;

  // 1. Webhook signature validation
  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    throw new Error('Invalid Razorpay webhook signature.');
  }

  const rzpEvent = payload.event;
  const subEntity = payload.payload?.subscription?.entity;
  const paymentEntity = payload.payload?.payment?.entity;
  const payloadHash = crypto
    .createHash('sha256')
    .update(typeof rawBody === 'string' || Buffer.isBuffer(rawBody) ? rawBody : JSON.stringify(payload))
    .digest('hex');
  const effectiveEventId = eventId || payload.id || `evt_sha256_${payloadHash}`;

  if (!isSupabaseConfigured) {
    return { received: true, event: rzpEvent, skippedPersistence: true };
  }

  // 2. Idempotency Check
  const { data: existingEvent } = await supabaseAdmin
    .from('subscription_webhook_events')
    .select('id')
    .eq('event_id', effectiveEventId)
    .maybeSingle();

  if (existingEvent) {
    return { received: true, duplicate: true };
  }

  // 3. Process event
  const subscriptionId = subEntity?.id || paymentEntity?.subscription_id;

  if (subscriptionId) {
    const { data: subRecord } = await supabaseAdmin
      .from('subscriptions')
      .select('*')
      .eq('razorpay_subscription_id', subscriptionId)
      .maybeSingle();

    if (subRecord) {
      let updatedStatus = subRecord.status;
      let currentPeriodStart = subRecord.current_period_start;
      let currentPeriodEnd = subRecord.current_period_end;
      let cancelAtPeriodEnd = subRecord.cancel_at_period_end;

      if (subEntity?.current_start) {
        currentPeriodStart = new Date(subEntity.current_start * 1000).toISOString();
      }
      if (subEntity?.current_end) {
        currentPeriodEnd = new Date(subEntity.current_end * 1000).toISOString();
      }

      switch (rzpEvent) {
        case 'subscription.authenticated':
          updatedStatus = 'trialing';
          break;

        case 'subscription.activated':
          updatedStatus = 'active';
          break;

        case 'subscription.charged':
        case 'invoice.paid':
          updatedStatus = 'active';
          break;

        case 'subscription.pending':
          updatedStatus = 'pending';
          break;

        case 'subscription.halted':
          updatedStatus = 'halted';
          break;

        case 'subscription.cancelled':
          updatedStatus = 'cancelled';
          cancelAtPeriodEnd = true;
          break;

        case 'subscription.completed':
          updatedStatus = 'completed';
          break;

        case 'payment.failed':
          updatedStatus = 'pending';
          break;
      }

      await supabaseAdmin
        .from('subscriptions')
        .update({
          status: updatedStatus,
          current_period_start: currentPeriodStart,
          current_period_end: currentPeriodEnd,
          cancel_at_period_end: cancelAtPeriodEnd,
          updated_at: new Date().toISOString(),
        })
        .eq('razorpay_subscription_id', subscriptionId);

      if (subRecord.user_id) {
        const effectiveEnd = currentPeriodEnd || subRecord.trial_end;
        const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > Date.now() : true;

        let isPermitted = false;
        if (updatedStatus === 'trialing' || updatedStatus === 'active') {
          isPermitted = true;
        } else if (updatedStatus === 'cancelled' && cancelAtPeriodEnd) {
          isPermitted = isStillWithinPeriod;
        }

        const webhookUpdatedState: SubscriptionStatusResponse = {
          status: updatedStatus.toUpperCase() as any,
          rawStatus: updatedStatus,
          isPremium: isPermitted,
          trialEnd: subRecord.trial_end,
          currentPeriodEnd: currentPeriodEnd,
          cancelAtPeriodEnd: Boolean(cancelAtPeriodEnd),
          subscriptionId,
          planName: subRecord.plan_name || 'DealGuard Pro',
          amount: subRecord.amount ? Number(subRecord.amount) : 399,
          hasUsedTrial: true,
        };
        persistSubscription(subRecord.user_id, webhookUpdatedState);
      }
    }
  }

  // 4. Log event for idempotency
  const { error: insertErr } = await supabaseAdmin.from('subscription_webhook_events').insert({
    event_id: effectiveEventId,
    event_type: rzpEvent,
    subscription_id: subscriptionId || null,
    payload,
    processed_at: new Date().toISOString(),
  });

  if (insertErr && insertErr.code === '23505') {
    return { received: true, duplicate: true };
  }

  return { received: true, event: rzpEvent };
}
