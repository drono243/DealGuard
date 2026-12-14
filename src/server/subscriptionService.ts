import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getSupabaseAdmin,
  isServerSupabaseConfigured,
  isProductionRuntime,
} from './supabaseAdmin.js';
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

export class SubscriptionServiceError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'SubscriptionServiceError';
    this.status = status;
    this.code = code;
  }
}

export interface SubscriptionServiceDeps {
  getSupabaseAdmin: typeof getSupabaseAdmin;
  isSupabaseConfigured: () => boolean;
  isProduction: () => boolean;
  createRazorpaySubscription: typeof createRazorpaySubscription;
  cancelRazorpaySubscription: typeof cancelRazorpaySubscription;
  getRazorpaySubscription: typeof getRazorpaySubscription;
  verifySubscriptionPaymentSignature: typeof verifySubscriptionPaymentSignature;
  verifyWebhookSignature: typeof verifyWebhookSignature;
  getRazorpayConfig: typeof getRazorpayConfig;
  getPlanDetailsForCycle: typeof getPlanDetailsForCycle;
}

const defaultDeps: SubscriptionServiceDeps = {
  getSupabaseAdmin,
  isSupabaseConfigured: isServerSupabaseConfigured,
  isProduction: isProductionRuntime,
  createRazorpaySubscription,
  cancelRazorpaySubscription,
  getRazorpaySubscription,
  verifySubscriptionPaymentSignature,
  verifyWebhookSignature,
  getRazorpayConfig,
  getPlanDetailsForCycle,
};

let activeDeps: SubscriptionServiceDeps = { ...defaultDeps };

export function setSubscriptionServiceDepsForTesting(
  overrides: Partial<SubscriptionServiceDeps> | null
): void {
  activeDeps = overrides ? { ...defaultDeps, ...overrides } : { ...defaultDeps };
}

// Local disk persistence ONLY for unconfigured local development mode
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'subscriptions.json');

function loadPersistentStore(): Map<string, SubscriptionStatusResponse> {
  const store = new Map<string, SubscriptionStatusResponse>();
  if (isProductionRuntime()) {
    return store;
  }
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
const localPendingSubscriptions = new Map<string, { subscriptionId: string; planId: string }>();
const pendingCreateLocks = new Map<string, Promise<any>>();

export function resetLocalSubscriptionStoresForTesting(): void {
  serverSubscriptionStore.clear();
  localPendingSubscriptions.clear();
  pendingCreateLocks.clear();
}

export function persistSubscription(userId: string, sub: SubscriptionStatusResponse) {
  if (activeDeps.isProduction() || activeDeps.isSupabaseConfigured()) {
    // Do not maintain an authoritative local disk entitlement cache in configured/production mode
    return;
  }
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

function assertConfiguredInProduction(): void {
  if (activeDeps.isProduction() && !activeDeps.isSupabaseConfigured()) {
    throw new SubscriptionServiceError(
      503,
      'CONFIG_MISSING',
      'Subscription verification service is temporarily unavailable.'
    );
  }
}

function isTransientDbNetworkError(err: any): boolean {
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('socket hang up') ||
    msg.includes('network')
  );
}

function isMissingSchemaColumnError(err: any, columnName: string): boolean {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '');
  const escaped = columnName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    new RegExp(`could not find the ['"]?${escaped}['"]? column|column .*${escaped}.* does not exist`, 'i').test(msg)
  );
}

function isMissingSchemaTableError(err: any, tableName: string): boolean {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '');
  const escaped = tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    new RegExp(
      `could not find the table ['"]?(?:public\\.)?${escaped}['"]?|relation ['"]?(?:public\\.)?${escaped}['"]? does not exist`,
      'i'
    ).test(msg)
  );
}

function isPermissionDeniedError(err: any): boolean {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '');
  return code === '42501' || /permission denied|row-level security policy/i.test(msg);
}

async function execMaybeSingle<T = any>(
  buildQuery: () => any
): Promise<{ data: T | null; error: any }> {
  const runOnce = async () => {
    const q = buildQuery();
    if (typeof q?.limit === 'function') {
      return await q.limit(1).maybeSingle();
    }
    return await q.maybeSingle();
  };

  let res = await runOnce();
  if (res?.error && isTransientDbNetworkError(res.error)) {
    await new Promise((r) => setTimeout(r, 120));
    res = await runOnce();
  }
  return res;
}

function mapSubscriptionDbError(
  op: string,
  err: any,
  fallbackMessage: string,
  tableName = 'subscriptions'
): SubscriptionServiceError {
  console.error('[DealGuard Subscription DB Error]', {
    op,
    code: err?.code,
    message: err?.message,
    details: err?.details,
    hint: err?.hint,
  });

  if (isMissingSchemaTableError(err, tableName)) {
    return new SubscriptionServiceError(
      503,
      'SCHEMA_MISSING',
      `Database table '${tableName}' is not initialized yet. Please run supabase-schema.sql in your Supabase SQL Editor and try again.`
    );
  }

  if (isPermissionDeniedError(err)) {
    return new SubscriptionServiceError(
      503,
      'DATABASE_PERMISSION_ERROR',
      'Database permission error while verifying trial eligibility. Please verify SUPABASE_SERVICE_ROLE_KEY in server environment variables is the service_role key.'
    );
  }

  return new SubscriptionServiceError(503, 'DATABASE_UNAVAILABLE', fallbackMessage);
}

async function readProfileTrialUsed(
  db: any,
  userId: string,
  fallbackMessage: string
): Promise<boolean> {
  try {
    const { data: profile, error: profileErr } = await execMaybeSingle<{ has_used_trial?: boolean }>(() =>
      db.from('profiles').select('has_used_trial').eq('user_id', userId)
    );

    if (!profileErr) {
      return Boolean(profile?.has_used_trial);
    }

    if (
      isMissingSchemaColumnError(profileErr, 'has_used_trial') ||
      isMissingSchemaTableError(profileErr, 'profiles')
    ) {
      console.warn(
        '[DealGuard DB Warning] profiles.has_used_trial unavailable; falling back to auth app_metadata & subscriptions:',
        profileErr?.code,
        profileErr?.message
      );
      if (typeof db?.auth?.admin?.getUserById === 'function') {
        try {
          const { data: userData } = await db.auth.admin.getUserById(userId);
          return Boolean(userData?.user?.app_metadata?.has_used_trial);
        } catch {
          return false;
        }
      }
      return false;
    }

    throw mapSubscriptionDbError('profiles.select(has_used_trial)', profileErr, fallbackMessage, 'profiles');
  } catch (err) {
    if (err instanceof SubscriptionServiceError) throw err;
    throw mapSubscriptionDbError('profiles.select(has_used_trial)', err, fallbackMessage, 'profiles');
  }
}

async function markTrialUsedBestEffort(db: any, userId: string): Promise<void> {
  try {
    const { error: profUpdateErr } = await db
      .from('profiles')
      .update({ has_used_trial: true })
      .eq('user_id', userId);
    if (profUpdateErr) {
      console.warn('[DealGuard DB Warning] Could not update profiles.has_used_trial:', profUpdateErr.message);
    }
  } catch (err: any) {
    console.warn('[DealGuard DB Warning] profiles.has_used_trial update threw:', err?.message || err);
  }

  if (
    typeof db?.auth?.admin?.getUserById === 'function' &&
    typeof db?.auth?.admin?.updateUserById === 'function'
  ) {
    try {
      const { data: userData } = await db.auth.admin.getUserById(userId);
      const existingMeta = userData?.user?.app_metadata || {};
      if (!existingMeta.has_used_trial) {
        await db.auth.admin.updateUserById(userId, {
          app_metadata: { ...existingMeta, has_used_trial: true },
        });
      }
    } catch {}
  }
}

interface AppMetaTrialRecord {
  status: 'trialing' | 'cancelled';
  trial_start: string;
  trial_end: string;
  cancel_at_period_end: boolean;
}

function hasAdminUserApi(db: any): boolean {
  return (
    typeof db?.auth?.admin?.getUserById === 'function' &&
    typeof db?.auth?.admin?.updateUserById === 'function'
  );
}

function formatAppMetaTrialStatus(
  metaTrial: AppMetaTrialRecord | null | undefined,
  hasUsedTrialFlag: boolean
): SubscriptionStatusResponse {
  if (!metaTrial || !metaTrial.trial_end) {
    return {
      status: 'NO_SUBSCRIPTION',
      rawStatus: null,
      isPremium: false,
      trialEnd: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      subscriptionId: null,
      planName: 'DealGuard Pro',
      amount: 399,
      hasUsedTrial: hasUsedTrialFlag,
    };
  }

  const trialEndMs = new Date(metaTrial.trial_end).getTime();
  const isActiveTrial = Number.isFinite(trialEndMs) && Date.now() < trialEndMs;

  if (metaTrial.status === 'cancelled' && !metaTrial.cancel_at_period_end) {
    return {
      status: 'CANCELLED',
      rawStatus: 'cancelled',
      isPremium: false,
      trialEnd: metaTrial.trial_end,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      subscriptionId: null,
      planName: 'DealGuard Pro (7-Day Trial)',
      amount: 399,
      hasUsedTrial: true,
    };
  }

  return {
    status: isActiveTrial ? 'TRIALING' : 'EXPIRED',
    rawStatus: isActiveTrial ? 'trialing' : 'expired',
    isPremium: isActiveTrial,
    trialEnd: metaTrial.trial_end,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: Boolean(metaTrial.cancel_at_period_end),
    subscriptionId: null,
    planName: 'DealGuard Pro (7-Day Trial)',
    amount: 399,
    hasUsedTrial: true,
  };
}

async function getAppMetaTrialStatus(db: any, userId: string): Promise<SubscriptionStatusResponse | null> {
  if (!hasAdminUserApi(db)) return null;
  try {
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error || !data?.user) return null;
    const appMeta = data.user.app_metadata || {};
    const metaTrial = appMeta.cardless_trial as AppMetaTrialRecord | undefined;
    const hasUsed = Boolean(appMeta.has_used_trial || metaTrial?.trial_end);
    return formatAppMetaTrialStatus(metaTrial, hasUsed);
  } catch {
    return null;
  }
}

async function activateAppMetaTrial(
  db: any,
  userId: string
): Promise<{ success: boolean; subscription: SubscriptionStatusResponse; alreadyActive?: boolean }> {
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data?.user) {
    throw new SubscriptionServiceError(
      503,
      'DATABASE_UNAVAILABLE',
      'Unable to verify trial eligibility right now. Please try again shortly.'
    );
  }

  const appMeta = data.user.app_metadata || {};
  const existingTrial = appMeta.cardless_trial as AppMetaTrialRecord | undefined;
  const existingStatus = formatAppMetaTrialStatus(existingTrial, Boolean(appMeta.has_used_trial));

  if (existingStatus.status === 'TRIALING' && existingStatus.isPremium) {
    return { success: true, alreadyActive: true, subscription: existingStatus };
  }

  if (appMeta.has_used_trial || existingTrial?.trial_end || existingTrial?.trial_start) {
    throw new SubscriptionServiceError(
      400,
      'TRIAL_ALREADY_USED',
      'A 7-day free trial has already been used for this account.'
    );
  }

  const now = new Date();
  const trialStart = now.toISOString();
  const trialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const newTrial: AppMetaTrialRecord = {
    status: 'trialing',
    trial_start: trialStart,
    trial_end: trialEnd,
    cancel_at_period_end: false,
  };

  const { error: updateErr } = await db.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...appMeta,
      has_used_trial: true,
      cardless_trial: newTrial,
    },
  });

  if (updateErr) {
    throw new SubscriptionServiceError(
      503,
      'DATABASE_UNAVAILABLE',
      'Unable to activate free trial right now. Please try again shortly.'
    );
  }

  return {
    success: true,
    subscription: formatAppMetaTrialStatus(newTrial, true),
  };
}

/**
 * Server-side evaluation of subscription access rights.
 * Fails closed whenever authoritative database verification cannot be completed.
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
  assertConfiguredInProduction();

  const evaluateLocalDev = (cached: SubscriptionStatusResponse): SubscriptionStatusResponse => {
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

    return cached;
  };

  // Local non-production sandbox mode ONLY when Supabase is not configured
  if (!activeDeps.isSupabaseConfigured()) {
    const cached = serverSubscriptionStore.get(userId);
    return cached ? evaluateLocalDev(cached) : defaultResponse;
  }

  const db = activeDeps.getSupabaseAdmin();

  const hasUsedTrial = await readProfileTrialUsed(
    db,
    userId,
    'Unable to verify account profile right now. Please try again shortly.'
  );

  const { data: sub, error } = await execMaybeSingle(() =>
    db.from('subscriptions').select('*').eq('user_id', userId)
  );

  if (error) {
    if (isMissingSchemaTableError(error, 'subscriptions') && hasAdminUserApi(db)) {
      const metaStatus = await getAppMetaTrialStatus(db, userId);
      if (metaStatus) {
        return {
          ...metaStatus,
          hasUsedTrial: hasUsedTrial || metaStatus.hasUsedTrial,
        };
      }
    }
    throw mapSubscriptionDbError(
      'getSubscriptionStatus.subscriptions',
      error,
      'Unable to verify subscription status right now. Please try again shortly.'
    );
  }

  if (!sub) {
    if (hasUsedTrial && hasAdminUserApi(db)) {
      const metaStatus = await getAppMetaTrialStatus(db, userId);
      if (metaStatus && metaStatus.status !== 'NO_SUBSCRIPTION') {
        return metaStatus;
      }
    }
    return {
      ...defaultResponse,
      hasUsedTrial,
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
        computedState = 'EXPIRED';
        isPremium = false;
      }
      break;

    case 'active':
      computedState = 'ACTIVE';
      isPremium = true;
      if (subscription.cancel_at_period_end) {
        if (periodEnd && now > periodEnd) {
          computedState = 'CANCELLED';
          isPremium = false;
        }
      }
      break;

    case 'pending':
    case 'past_due':
    case 'halted':
      computedState = 'PAST_DUE';
      isPremium = false;
      break;

    case 'cancelled':
      computedState = 'CANCELLED';
      if (subscription.cancel_at_period_end) {
        const effectiveEnd = periodEnd || trialEnd;
        isPremium = Boolean(effectiveEnd && now < effectiveEnd);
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

  const rzpCfg = activeDeps.getRazorpayConfig();
  const isYearlyPlan = Boolean(
    rzpCfg.yearlyPlanId && subscription.razorpay_plan_id === rzpCfg.yearlyPlanId
  );
  const resolvedPlanName =
    computedState === 'TRIALING' && !subscription.razorpay_subscription_id
      ? 'DealGuard Pro (7-Day Trial)'
      : isYearlyPlan
      ? 'DealGuard Pro (Yearly)'
      : 'DealGuard Pro (Monthly)';
  const resolvedAmount = isYearlyPlan ? 3599 : 399;

  return {
    status: computedState,
    rawStatus: subscription.status,
    isPremium,
    trialEnd: subscription.trial_end,
    currentPeriodEnd: subscription.current_period_end,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    subscriptionId: subscription.razorpay_subscription_id,
    planName: resolvedPlanName,
    amount: resolvedAmount,
    hasUsedTrial:
      hasUsedTrial ||
      Boolean(subscription.trial_start) ||
      Boolean(subscription.trial_end) ||
      computedState === 'TRIALING' ||
      computedState === 'ACTIVE' ||
      computedState === 'EXPIRED',
  };
}

/**
 * Activates an immediate cardless 7-day free trial for a new eligible user.
 * Fails closed if authoritative DB checks or writes fail in configured mode.
 */
export async function activateCardlessTrial(
  userId: string,
  _userEmail?: string
): Promise<{ success: boolean; subscription: SubscriptionStatusResponse; alreadyActive?: boolean }> {
  if (!userId) {
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  if (!activeDeps.isSupabaseConfigured()) {
    const cachedUserSub = serverSubscriptionStore.get(userId);
    if (cachedUserSub?.isPremium && cachedUserSub.status === 'ACTIVE') {
      return { success: true, alreadyActive: true, subscription: cachedUserSub };
    }
    if (cachedUserSub?.isPremium && cachedUserSub.status === 'TRIALING') {
      const trialEndMs = cachedUserSub.trialEnd ? new Date(cachedUserSub.trialEnd).getTime() : 0;
      if (trialEndMs > Date.now()) {
        return { success: true, alreadyActive: true, subscription: cachedUserSub };
      }
    }
    if (cachedUserSub?.hasUsedTrial && !cachedUserSub.isPremium) {
      throw new SubscriptionServiceError(400, 'TRIAL_ALREADY_USED', 'A 7-day free trial has already been used for this account.');
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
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
    return { success: true, subscription: verifiedState };
  }

  const db = activeDeps.getSupabaseAdmin();

  const { data: existingSub, error: subReadErr } = await execMaybeSingle(() =>
    db.from('subscriptions').select('*').eq('user_id', userId)
  );

  if (subReadErr) {
    if (isMissingSchemaTableError(subReadErr, 'subscriptions') && hasAdminUserApi(db)) {
      console.warn(
        '[DealGuard DB Warning] public.subscriptions table not found; activating cardless trial in server-only auth app_metadata.'
      );
      return activateAppMetaTrial(db, userId);
    }
    throw mapSubscriptionDbError(
      'activateCardlessTrial.subscriptions.select',
      subReadErr,
      'Unable to verify trial eligibility right now. Please try again shortly.'
    );
  }

  if (existingSub) {
    const nowMs = Date.now();
    const trialEndMs = existingSub.trial_end ? new Date(existingSub.trial_end).getTime() : 0;
    const periodEndMs = existingSub.current_period_end ? new Date(existingSub.current_period_end).getTime() : 0;

    if (existingSub.status === 'active' && (!existingSub.cancel_at_period_end || periodEndMs > nowMs)) {
      const currentStatus = await getSubscriptionStatus(userId);
      return { success: true, alreadyActive: true, subscription: currentStatus };
    }

    if (['trialing', 'authenticated'].includes(existingSub.status) && trialEndMs > nowMs) {
      const currentStatus = await getSubscriptionStatus(userId);
      return { success: true, alreadyActive: true, subscription: currentStatus };
    }

    if (existingSub.trial_start || existingSub.trial_end || existingSub.status === 'trialing') {
      throw new SubscriptionServiceError(400, 'TRIAL_ALREADY_USED', 'A 7-day free trial has already been used for this account.');
    }
  }

  const profileUsedTrial = await readProfileTrialUsed(
    db,
    userId,
    'Unable to verify trial eligibility right now. Please try again shortly.'
  );

  if (profileUsedTrial) {
    throw new SubscriptionServiceError(400, 'TRIAL_ALREADY_USED', 'A 7-day free trial has already been used for this account.');
  }

  const now = new Date();
  const trialStart = now.toISOString();
  const trialEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { error: upsertErr } = await db.from('subscriptions').upsert(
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

  if (upsertErr) {
    throw mapSubscriptionDbError(
      'activateCardlessTrial.subscriptions.upsert',
      upsertErr,
      'Unable to activate free trial right now. Please try again shortly.'
    );
  }

  await markTrialUsedBestEffort(db, userId);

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

  return {
    success: true,
    subscription: verifiedState,
  };
}

/**
 * Creates a paid Razorpay subscription idempotently for a user.
 * Prevents multiple pending or active Razorpay subscriptions for the same user.
 */
export async function createPaidSubscription(
  userId: string,
  userEmail: string,
  billingCycle: 'monthly' | 'yearly' = 'monthly'
) {
  if (!userId) {
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  const cycle: 'monthly' | 'yearly' = billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const lockKey = `${userId}:${cycle}`;

  const inFlight = pendingCreateLocks.get(lockKey);
  if (inFlight) {
    return inFlight;
  }

  const run = async () => {
    const planInfo = activeDeps.getPlanDetailsForCycle(cycle);
    const rzpConfig = activeDeps.getRazorpayConfig();

    if (activeDeps.isSupabaseConfigured()) {
      const db = activeDeps.getSupabaseAdmin();
      const { data: existingSub, error: readErr } = await db
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (readErr) {
        throw new SubscriptionServiceError(
          503,
          'DATABASE_UNAVAILABLE',
          'Unable to verify existing subscription right now. Please try again shortly.'
        );
      }

      if (existingSub) {
        const periodEndMs = existingSub.current_period_end
          ? new Date(existingSub.current_period_end).getTime()
          : 0;

        if (
          existingSub.status === 'active' &&
          (!existingSub.cancel_at_period_end || periodEndMs > Date.now())
        ) {
          throw new SubscriptionServiceError(
            409,
            'ALREADY_ACTIVE',
            'You already have an active DealGuard Pro subscription.'
          );
        }

        // Reuse an existing pending ("created") Razorpay subscription for this user & plan
        if (
          existingSub.status === 'created' &&
          existingSub.razorpay_subscription_id &&
          existingSub.razorpay_plan_id === planInfo.planId
        ) {
          let rzpExisting: RazorpaySubscriptionResponse;
          try {
            rzpExisting = await activeDeps.getRazorpaySubscription(existingSub.razorpay_subscription_id);
          } catch {
            throw new SubscriptionServiceError(
              503,
              'PROVIDER_UNAVAILABLE',
              'Unable to verify pending subscription with payment provider right now. Please try again shortly.'
            );
          }

          if (rzpExisting.status === 'active' || rzpExisting.status === 'authenticated') {
            throw new SubscriptionServiceError(
              409,
              'ALREADY_ACTIVE',
              'You already have an active or authorized DealGuard Pro subscription.'
            );
          }

          if (rzpExisting.status === 'created') {
            return {
              subscriptionId: existingSub.razorpay_subscription_id,
              keyId: rzpConfig.keyId,
              amount: planInfo.amount,
              currency: planInfo.currency,
              planName: planInfo.planName,
              billingCycle: cycle,
              reused: true,
            };
          }
        } else if (existingSub.status === 'created' && existingSub.razorpay_subscription_id) {
          // If switching cycle, ensure the existing pending mandate wasn't already paid
          try {
            const rzpExisting = await activeDeps.getRazorpaySubscription(existingSub.razorpay_subscription_id);
            if (rzpExisting.status === 'active' || rzpExisting.status === 'authenticated') {
              throw new SubscriptionServiceError(
                409,
                'ALREADY_ACTIVE',
                'You already have an active or authorized DealGuard Pro subscription.'
              );
            }
          } catch (err) {
            if (err instanceof SubscriptionServiceError) throw err;
            throw new SubscriptionServiceError(
              503,
              'PROVIDER_UNAVAILABLE',
              'Unable to verify pending subscription with payment provider right now. Please try again shortly.'
            );
          }
        }
      }
    } else {
      const existingLocal = localPendingSubscriptions.get(userId);
      if (existingLocal && existingLocal.planId === planInfo.planId) {
        return {
          subscriptionId: existingLocal.subscriptionId,
          keyId: rzpConfig.keyId,
          amount: planInfo.amount,
          currency: planInfo.currency,
          planName: planInfo.planName,
          billingCycle: cycle,
          reused: true,
        };
      }
    }

    const rzpSubscription = await activeDeps.createRazorpaySubscription({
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

    if (activeDeps.isSupabaseConfigured()) {
      const { error: upsertErr } = await activeDeps.getSupabaseAdmin().from('subscriptions').upsert(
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

      if (upsertErr) {
        throw new SubscriptionServiceError(
          503,
          'DATABASE_UNAVAILABLE',
          'Unable to save subscription initialization right now. Please try again shortly.'
        );
      }
    } else {
      localPendingSubscriptions.set(userId, {
        subscriptionId: rzpSubscription.id,
        planId: rzpSubscription.plan_id,
      });
    }

    return {
      subscriptionId: rzpSubscription.id,
      keyId: rzpConfig.keyId,
      amount: planInfo.amount,
      currency: planInfo.currency,
      planName: planInfo.planName,
      billingCycle: cycle,
    };
  };

  const promise = run().finally(() => {
    pendingCreateLocks.delete(lockKey);
  });
  pendingCreateLocks.set(lockKey, promise);
  return promise;
}

/**
 * Initiates subscription or trial based on user eligibility.
 */
export async function startSubscriptionTrial(
  userId: string,
  userEmail: string,
  billingCycle: 'monthly' | 'yearly' = 'monthly'
) {
  if (!userId) {
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  let hasUsedTrial = false;
  if (!activeDeps.isSupabaseConfigured()) {
    const cached = serverSubscriptionStore.get(userId);
    hasUsedTrial = Boolean(cached?.hasUsedTrial);
  } else {
    const db = activeDeps.getSupabaseAdmin();
    hasUsedTrial = await readProfileTrialUsed(
      db,
      userId,
      'Unable to verify trial eligibility right now. Please try again shortly.'
    );

    if (!hasUsedTrial) {
      const { data: existingSub, error: subErr } = await execMaybeSingle<{
        trial_start?: string | null;
        trial_end?: string | null;
      }>(() => db.from('subscriptions').select('trial_start, trial_end').eq('user_id', userId));

      if (subErr) {
        if (isMissingSchemaTableError(subErr, 'subscriptions') && hasAdminUserApi(db)) {
          const metaStatus = await getAppMetaTrialStatus(db, userId);
          if (metaStatus?.hasUsedTrial) {
            hasUsedTrial = true;
          }
        } else {
          throw mapSubscriptionDbError(
            'startSubscriptionTrial.subscriptions.select',
            subErr,
            'Unable to verify trial eligibility right now. Please try again shortly.'
          );
        }
      } else if (existingSub?.trial_start || existingSub?.trial_end) {
        hasUsedTrial = true;
      }
    }
  }

  if (!hasUsedTrial) {
    return activateCardlessTrial(userId, userEmail);
  }

  return createPaidSubscription(userId, userEmail, billingCycle);
}

/**
 * Verifies the client payment signature, authoritative ownership, and live Razorpay status,
 * failing closed whenever ownership or current status cannot be authoritatively verified.
 */
export async function verifySubscriptionAuthorization(params: {
  userId: string;
  paymentId: string;
  subscriptionId: string;
  signature: string;
}) {
  const { userId, paymentId, subscriptionId, signature } = params;

  if (!userId) {
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  if (!paymentId || !subscriptionId || !signature) {
    throw new SubscriptionServiceError(400, 'INVALID_PARAMS', 'Missing payment or subscription verification parameters.');
  }

  // 1. Verify Razorpay cryptographic signature
  const isValid = activeDeps.verifySubscriptionPaymentSignature({ paymentId, subscriptionId, signature });
  if (!isValid) {
    throw new SubscriptionServiceError(400, 'INVALID_SIGNATURE', 'Invalid Razorpay signature. Authorization verification failed.');
  }

  // 2. Verify subscription ownership in Supabase (fail closed on DB errors)
  let existingPlanIdFromDb: string | null = null;
  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    const { data: existingByRzpId, error: ownLookupErr } = await db
      .from('subscriptions')
      .select('user_id, razorpay_plan_id')
      .eq('razorpay_subscription_id', subscriptionId)
      .maybeSingle();

    if (ownLookupErr) {
      throw new SubscriptionServiceError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to verify subscription ownership right now. Please try again shortly.'
      );
    }

    if (existingByRzpId && existingByRzpId.user_id !== userId) {
      throw new SubscriptionServiceError(
        403,
        'OWNERSHIP_MISMATCH',
        'Subscription ownership mismatch. This payment belongs to another account.'
      );
    }
    existingPlanIdFromDb = existingByRzpId?.razorpay_plan_id || null;
  }

  // 3. Authoritatively verify live subscription status & ownership notes from Razorpay API (FAIL CLOSED!)
  let rzpSub: RazorpaySubscriptionResponse;
  try {
    rzpSub = await activeDeps.getRazorpaySubscription(subscriptionId);
  } catch {
    throw new SubscriptionServiceError(
      503,
      'PROVIDER_UNAVAILABLE',
      'Unable to authoritatively verify subscription status with Razorpay right now. Please try again shortly.'
    );
  }

  if (!rzpSub || !rzpSub.notes?.user_id || rzpSub.notes.user_id !== userId) {
    throw new SubscriptionServiceError(
      403,
      'OWNERSHIP_MISMATCH',
      'Subscription ownership could not be verified for the authenticated account.'
    );
  }

  if (rzpSub.status !== 'active' && rzpSub.status !== 'authenticated') {
    throw new SubscriptionServiceError(
      400,
      'INVALID_SUBSCRIPTION_STATUS',
      `Subscription is not authorized or active (status: ${rzpSub.status || 'unknown'}).`
    );
  }

  // 4. Determine timestamps & plan
  const rzpCfg = activeDeps.getRazorpayConfig();
  let planId = rzpSub.plan_id || existingPlanIdFromDb;
  if (!planId && activeDeps.isSupabaseConfigured()) {
    const { data: existingDbSub, error: planReadErr } = await activeDeps
      .getSupabaseAdmin()
      .from('subscriptions')
      .select('razorpay_plan_id')
      .eq('user_id', userId)
      .maybeSingle();
    if (planReadErr) {
      throw new SubscriptionServiceError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to verify subscription plan right now. Please try again shortly.'
      );
    }
    planId = existingDbSub?.razorpay_plan_id || null;
  }
  if (!planId) {
    planId = rzpCfg.monthlyPlanId;
  }

  const isYearly = Boolean(rzpCfg.yearlyPlanId && planId === rzpCfg.yearlyPlanId);
  const currentPeriodStart = new Date().toISOString();
  const currentPeriodEnd = rzpSub.current_end
    ? new Date(rzpSub.current_end * 1000).toISOString()
    : new Date(Date.now() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();

  // 5. Persist ACTIVE state to Supabase (fail closed if DB write fails)
  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    const { error: updateError } = await db.from('subscriptions').upsert(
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
      throw new SubscriptionServiceError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to record verified subscription right now. Please try again shortly.'
      );
    }

    await markTrialUsedBestEffort(db, userId);
  }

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
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  let sub: any = null;
  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    const { data, error } = await execMaybeSingle(() =>
      db.from('subscriptions').select('*').eq('user_id', userId)
    );

    if (error) {
      if (isMissingSchemaTableError(error, 'subscriptions') && hasAdminUserApi(db)) {
        const { data: userData } = await db.auth.admin.getUserById(userId);
        const appMeta = userData?.user?.app_metadata || {};
        const metaTrial = appMeta.cardless_trial as AppMetaTrialRecord | undefined;
        if (!metaTrial) {
          throw new SubscriptionServiceError(404, 'NOT_FOUND', 'No active subscription found to cancel.');
        }
        const updatedMetaTrial: AppMetaTrialRecord = {
          ...metaTrial,
          cancel_at_period_end: true,
        };
        await db.auth.admin.updateUserById(userId, {
          app_metadata: {
            ...appMeta,
            has_used_trial: true,
            cardless_trial: updatedMetaTrial,
          },
        });
        const updatedState = formatAppMetaTrialStatus(updatedMetaTrial, true);
        return {
          success: true,
          status: 'trialing',
          cancelAtPeriodEnd: true,
          isTrialCancelled: true,
          subscription: updatedState,
        };
      }
      throw mapSubscriptionDbError(
        'cancelSubscription.subscriptions.select',
        error,
        'Unable to verify subscription state right now. Please try again shortly.'
      );
    }
    sub = data;
  }

  const cached = !activeDeps.isSupabaseConfigured() ? serverSubscriptionStore.get(userId) : undefined;

  if (!sub && !cached) {
    throw new SubscriptionServiceError(404, 'NOT_FOUND', 'No active subscription found to cancel.');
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

  if (subId) {
    try {
      await activeDeps.cancelRazorpaySubscription(subId, !isTrial);
    } catch (rzpErr: any) {
      const msg = String(rzpErr?.message || '').toLowerCase();
      // Only proceed if Razorpay indicates already cancelled; fail closed on transient API outage
      if (!msg.includes('already') && !msg.includes('cancelled')) {
        throw new SubscriptionServiceError(
          503,
          'PROVIDER_UNAVAILABLE',
          'Unable to cancel subscription with payment provider right now. Please try again shortly.'
        );
      }
    }
  }

  const newStatus = isTrial ? 'trialing' : activeSub.status;
  if (activeDeps.isSupabaseConfigured()) {
    const { error: dbUpdateErr } = await activeDeps
      .getSupabaseAdmin()
      .from('subscriptions')
      .update({
        cancel_at_period_end: true,
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (dbUpdateErr) {
      throw new SubscriptionServiceError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to record subscription cancellation right now. Please try again shortly.'
      );
    }
  }

  const trialEnd = activeSub.trial_end || cached?.trialEnd || null;
  const currentPeriodEnd = activeSub.current_period_end || cached?.currentPeriodEnd || null;
  const effectiveEnd = currentPeriodEnd || trialEnd;
  const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > Date.now() : true;

  const updatedState: SubscriptionStatusResponse = {
    status: isTrial ? 'TRIALING' : 'ACTIVE',
    rawStatus: newStatus,
    isPremium: isStillWithinPeriod,
    trialEnd,
    currentPeriodEnd,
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
 * Handles incoming Razorpay Webhook notifications with strict signature validation,
 * signed-body-only deduplication, and atomic claim-first concurrency control.
 */
export async function processRazorpayWebhook(params: {
  rawBody: string | Buffer;
  signature: string;
  payload: any;
}) {
  const { rawBody, signature, payload } = params;

  // 1. Verify Razorpay webhook HMAC-SHA256 signature over raw request body
  const isValid = activeDeps.verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    throw new SubscriptionServiceError(400, 'INVALID_SIGNATURE', 'Invalid Razorpay webhook signature.');
  }

  assertConfiguredInProduction();

  const rzpEvent = typeof payload?.event === 'string' ? payload.event : '';
  const subEntity = payload?.payload?.subscription?.entity;
  const paymentEntity = payload?.payload?.payment?.entity;
  const subscriptionId = subEntity?.id || paymentEntity?.subscription_id || null;

  // 2. Derive deduplication key strictly from the SIGNED body (id or SHA-256 of rawBody),
  // never trusting unsigned HTTP headers like x-razorpay-event-id.
  const bodyBuffer =
    typeof rawBody === 'string'
      ? Buffer.from(rawBody, 'utf8')
      : Buffer.isBuffer(rawBody)
      ? rawBody
      : Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
  const payloadHash = crypto.createHash('sha256').update(bodyBuffer).digest('hex');
  const signedBodyId = typeof payload?.id === 'string' && payload.id.trim() ? payload.id.trim() : '';
  const effectiveEventId = signedBodyId || `evt_sha256_${payloadHash}`;

  if (!activeDeps.isSupabaseConfigured()) {
    return { received: true, event: rzpEvent, skippedPersistence: true };
  }

  const db = activeDeps.getSupabaseAdmin();

  // 3. Claim event atomically FIRST (relies on UNIQUE(event_id) in subscription_webhook_events)
  const { error: claimErr } = await db.from('subscription_webhook_events').insert({
    event_id: effectiveEventId,
    event_type: rzpEvent || 'unknown',
    subscription_id: subscriptionId,
    payload,
    processed_at: new Date().toISOString(),
  });

  if (claimErr) {
    if (claimErr.code === '23505') {
      return { received: true, duplicate: true };
    }
    throw new SubscriptionServiceError(
      503,
      'DATABASE_UNAVAILABLE',
      'Unable to record webhook event claim right now.'
    );
  }

  // 4. Process claimed event; release claim on transient DB error so Razorpay can safely retry
  try {
    if (subscriptionId) {
      const { data: subRecord, error: subReadErr } = await db
        .from('subscriptions')
        .select('*')
        .eq('razorpay_subscription_id', subscriptionId)
        .maybeSingle();

      if (subReadErr) {
        throw new SubscriptionServiceError(
          503,
          'DATABASE_UNAVAILABLE',
          'Unable to load subscription record for webhook processing.'
        );
      }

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
          case 'subscription.charged':
          case 'invoice.paid':
            updatedStatus = 'active';
            break;

          case 'subscription.pending':
          case 'payment.failed':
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
        }

        const { error: subUpdateErr } = await db
          .from('subscriptions')
          .update({
            status: updatedStatus,
            current_period_start: currentPeriodStart,
            current_period_end: currentPeriodEnd,
            cancel_at_period_end: cancelAtPeriodEnd,
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_subscription_id', subscriptionId);

        if (subUpdateErr) {
          throw new SubscriptionServiceError(
            503,
            'DATABASE_UNAVAILABLE',
            'Unable to update subscription record for webhook event.'
          );
        }
      }
    }

    return { received: true, event: rzpEvent };
  } catch (err) {
    // Release claim so a legitimate retry from Razorpay can succeed after transient DB recovery
    try {
      await db.from('subscription_webhook_events').delete().eq('event_id', effectiveEventId);
    } catch {}
    throw err;
  }
}
