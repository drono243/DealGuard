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
const DATA_DIR = path.resolve(process.cwd(), '.data');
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

  // Check verified memory store first (immediate resilience)
  const cached = serverSubscriptionStore.get(userId);
  if (cached) {
    const cachedPeriodEnd = cached.currentPeriodEnd ? new Date(cached.currentPeriodEnd).getTime() : null;
    const cachedTrialEnd = cached.trialEnd ? new Date(cached.trialEnd).getTime() : null;
    const effectiveEnd = cachedPeriodEnd || cachedTrialEnd;

    if (cached.status === 'CANCELLED') {
      // If cancellation was scheduled at period end and we are still within the period, keep access active
      if (cached.cancelAtPeriodEnd && effectiveEnd && Date.now() < effectiveEnd) {
        return {
          ...cached,
          isPremium: true,
        };
      }
      return {
        ...cached,
        isPremium: false,
      };
    }
    if (cached.isPremium) {
      // If trial or subscription period has not expired, return verified state
      if (!effectiveEnd || effectiveEnd > Date.now()) {
        return cached;
      }
    }
  }

  if (!isSupabaseConfigured) {
    return cached || defaultResponse;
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

    if (error || !sub) {
      // If Supabase table is not yet migrated or has no record, fallback to cached verified session
      if (cached && cached.isPremium) {
        return cached;
      }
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
      hasUsedTrial: hasUsedTrial || computedState === 'TRIALING' || computedState === 'ACTIVE',
    };

    persistSubscription(userId, result);
    return result;
  } catch (err) {
    console.error('Error in getSubscriptionStatus:', err);
    return defaultResponse;
  }
}

/**
 * Initiates a 7-day free trial subscription via Razorpay for monthly or yearly plans.
 */
export async function startSubscriptionTrial(
  userId: string,
  userEmail: string,
  billingCycle: 'monthly' | 'yearly' = 'monthly'
) {
  if (!userId) {
    throw new Error('User authentication required.');
  }

  // Validate and sanitize billing cycle
  const cycle: 'monthly' | 'yearly' = billingCycle === 'yearly' ? 'yearly' : 'monthly';

  // 1. Verify user hasn't already used their trial or already active
  const cachedUserSub = serverSubscriptionStore.get(userId);
  if (cachedUserSub?.isPremium) {
    throw new Error('You already have an active subscription or trial.');
  }

  if (isSupabaseConfigured) {
    try {
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('has_used_trial')
        .eq('user_id', userId)
        .maybeSingle();

      if (profile?.has_used_trial) {
        throw new Error('A 7-day free trial has already been used for this account.');
      }

      // Check if active subscription already exists
      const { data: existingSub } = await supabaseAdmin
        .from('subscriptions')
        .select('id, status, trial_end')
        .eq('user_id', userId)
        .maybeSingle();

      if (existingSub) {
        if (['trialing', 'authenticated', 'active'].includes(existingSub.status)) {
          throw new Error('You already have an active subscription or trial.');
        }
      }
    } catch (dbCheckErr: any) {
      if (dbCheckErr.message?.includes('already')) {
        throw dbCheckErr;
      }
      console.warn('Supabase profile/subscription check notice:', dbCheckErr?.message);
    }
  }

  // 2. Resolve plan details based on selected billing cycle
  const planInfo = getPlanDetailsForCycle(cycle);

  // 3. Compute 7 days trial start_at unix timestamp for Razorpay
  const trialDurationSeconds = 7 * 24 * 60 * 60;
  const startAtUnix = Math.floor(Date.now() / 1000) + trialDurationSeconds;

  // 4. Create Subscription in Razorpay with start_at for 7-day trial
  const rzpConfig = getRazorpayConfig();
  const rzpSubscription = await createRazorpaySubscription({
    planId: planInfo.planId,
    totalCount: planInfo.totalCount,
    startAtUnix,
    notes: {
      user_id: userId,
      email: userEmail,
      plan_cycle: cycle,
      trial_days: '7',
    },
  });

  const trialStart = new Date().toISOString();
  const trialEnd = new Date(startAtUnix * 1000).toISOString();

  // 5. Save initial record into Supabase (graceful fallback if table is not yet migrated)
  try {
    const { error: upsertErr } = await supabaseAdmin.from('subscriptions').upsert(
      {
        user_id: userId,
        razorpay_subscription_id: rzpSubscription.id,
        razorpay_plan_id: rzpSubscription.plan_id,
        status: 'created',
        trial_start: trialStart,
        trial_end: trialEnd,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (upsertErr) {
      console.warn('[DealGuard DB Warning] subscriptions table insert warning:', upsertErr.message);
    }
  } catch (dbErr) {
    console.warn('[DealGuard DB Warning] Could not save initial subscription state to DB:', dbErr);
  }

  return {
    subscriptionId: rzpSubscription.id,
    keyId: rzpConfig.keyId,
    amount: planInfo.amount,
    currency: planInfo.currency,
    planName: planInfo.planName,
    billingCycle: cycle,
    trialDays: 7,
    trialEnd,
  };
}

/**
 * Verifies the client authorization payment signature and transitions subscription to TRIALING.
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

  // 2. Fetch fresh status from Razorpay API safely (non-blocking if API times out or lags)
  let rzpSub: RazorpaySubscriptionResponse | null = null;
  try {
    rzpSub = await getRazorpaySubscription(subscriptionId);
  } catch (apiErr: any) {
    console.warn(
      `[Razorpay API Notice] Could not fetch real-time subscription details for ${subscriptionId}: ${apiErr?.message}. Proceeding with verified cryptographic authorization signature.`
    );
  }

  // 3. Determine timestamps & plan
  const trialStart = new Date().toISOString();
  // Use start_at from Razorpay if available, otherwise 7 days from now
  const trialEnd = rzpSub?.start_at
    ? new Date(rzpSub.start_at * 1000).toISOString()
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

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

  // 4. Update Supabase subscriptions table (wrapped safely)
  if (isSupabaseConfigured) {
    try {
      const { error: updateError } = await supabaseAdmin.from('subscriptions').upsert(
        {
          user_id: userId,
          razorpay_subscription_id: subscriptionId,
          razorpay_plan_id: planId,
          status: 'trialing',
          trial_start: trialStart,
          trial_end: trialEnd,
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

    // 5. Mark trial as used on user profile
    try {
      await supabaseAdmin
        .from('profiles')
        .update({ has_used_trial: true })
        .eq('user_id', userId);
    } catch (profErr) {
      console.warn('Could not update profiles.has_used_trial:', profErr);
    }
  }

  // 6. Build verified state and record in server memory cache and disk store
  const verifiedState: SubscriptionStatusResponse = {
    status: 'TRIALING',
    rawStatus: 'trialing',
    isPremium: true,
    trialEnd,
    currentPeriodEnd: null,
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
  const effectiveEventId = eventId || payload.id || `evt_${Date.now()}`;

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
  await supabaseAdmin.from('subscription_webhook_events').insert({
    event_id: effectiveEventId,
    event_type: rzpEvent,
    subscription_id: subscriptionId || null,
    payload,
    processed_at: new Date().toISOString(),
  });

  return { received: true, event: rzpEvent };
}
