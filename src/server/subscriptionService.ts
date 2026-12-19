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
  RazorpayApiError,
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
  now: () => Date;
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
  now: () => new Date(),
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
const localTrialClaimsByEmail = new Map<string, { user_id: string; claimed_at: string; trial_end: string }>();
const pendingCreateLocks = new Map<string, Promise<any>>();
const trialActivationLocks = new Map<string, Promise<any>>();

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Normalizes an email address for free-trial deduplication:
 * - Trims and lowercases
 * - Strips +suffix aliases from the local part
 * - For gmail.com / googlemail.com: strips dots in local part and normalizes domain to gmail.com
 */
export function normalizeEmailForTrialClaim(email?: string | null): string {
  if (!email || typeof email !== 'string') return '';
  const cleaned = email.trim().toLowerCase();
  const atIndex = cleaned.indexOf('@');
  if (atIndex <= 0) return cleaned;

  let local = cleaned.slice(0, atIndex);
  let domain = cleaned.slice(atIndex + 1);

  const plusIndex = local.indexOf('+');
  if (plusIndex !== -1) {
    local = local.slice(0, plusIndex);
  }

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.replace(/\./g, '');
    domain = 'gmail.com';
  }

  return `${local}@${domain}`;
}

export function resetLocalSubscriptionStoresForTesting(): void {
  serverSubscriptionStore.clear();
  localPendingSubscriptions.clear();
  localTrialClaimsByEmail.clear();
  pendingCreateLocks.clear();
  trialActivationLocks.clear();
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

interface TrialClaimRow {
  user_id: string;
  email_normalized: string;
  claimed_at: string;
  trial_end: string;
}

async function resolveUserEmailForTrial(
  db: any,
  userId: string,
  providedEmail?: string
): Promise<string> {
  const direct = (providedEmail || '').trim();
  if (direct) return direct;
  if (typeof db?.auth?.admin?.getUserById === 'function') {
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error) {
      throw new SubscriptionServiceError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to verify trial eligibility right now. Please try again shortly.'
      );
    }
    if (data?.user?.email) {
      return String(data.user.email).trim();
    }
  }
  return '';
}

async function lookupTrialClaim(
  db: any,
  userId: string,
  emailNormalized: string
): Promise<{ claim: TrialClaimRow | null; tableMissing: boolean }> {
  const byUserRes = await execMaybeSingle<TrialClaimRow>(() =>
    db.from('trial_claims').select('*').eq('user_id', userId)
  );

  if (byUserRes?.error) {
    if (isMissingSchemaTableError(byUserRes.error, 'trial_claims')) {
      console.warn(
        '[DealGuard DB Warning] public.trial_claims table not found; run supabase-trial-hardening-migration.sql to enable cross-account trial claim protection.'
      );
      return { claim: null, tableMissing: true };
    }
    throw mapSubscriptionDbError(
      'trial_claims.select(user_id)',
      byUserRes.error,
      'Unable to verify trial eligibility right now. Please try again shortly.',
      'trial_claims'
    );
  }

  if (byUserRes?.data) {
    return { claim: byUserRes.data, tableMissing: false };
  }

  if (emailNormalized) {
    const byEmailRes = await execMaybeSingle<TrialClaimRow>(() =>
      db.from('trial_claims').select('*').eq('email_normalized', emailNormalized)
    );
    if (byEmailRes?.error) {
      if (isMissingSchemaTableError(byEmailRes.error, 'trial_claims')) {
        return { claim: null, tableMissing: true };
      }
      throw mapSubscriptionDbError(
        'trial_claims.select(email_normalized)',
        byEmailRes.error,
        'Unable to verify trial eligibility right now. Please try again shortly.',
        'trial_claims'
      );
    }
    if (byEmailRes?.data) {
      return { claim: byEmailRes.data, tableMissing: false };
    }
  }

  return { claim: null, tableMissing: false };
}

async function insertTrialClaimAtomic(
  db: any,
  claim: TrialClaimRow
): Promise<{ inserted: boolean; conflict: boolean; tableMissing: boolean }> {
  const table = db.from('trial_claims');
  if (!table || typeof table.insert !== 'function') {
    throw new SubscriptionServiceError(
      503,
      'DATABASE_UNAVAILABLE',
      'Unable to verify trial eligibility right now. Please try again shortly.'
    );
  }

  const { error } = await table.insert(claim);
  if (!error) {
    return { inserted: true, conflict: false, tableMissing: false };
  }
  if (error.code === '23505') {
    return { inserted: false, conflict: true, tableMissing: false };
  }
  if (isMissingSchemaTableError(error, 'trial_claims')) {
    return { inserted: false, conflict: false, tableMissing: true };
  }
  throw mapSubscriptionDbError(
    'trial_claims.insert',
    error,
    'Unable to activate free trial right now. Please try again shortly.',
    'trial_claims'
  );
}

async function releaseTrialClaimBestEffort(db: any, userId: string): Promise<void> {
  try {
    const tbl = db.from('trial_claims');
    if (typeof tbl?.delete === 'function') {
      await tbl.delete().eq('user_id', userId);
    }
  } catch (err: any) {
    console.warn('[DealGuard DB Warning] Could not roll back trial_claims row:', err?.message || err);
  }
}

function formatTrialClaimResponse(claim: TrialClaimRow): SubscriptionStatusResponse {
  const trialEndMs = new Date(claim.trial_end).getTime();
  const isActive = Number.isFinite(trialEndMs) && activeDeps.now().getTime() < trialEndMs;
  return {
    status: isActive ? 'TRIALING' : 'EXPIRED',
    rawStatus: isActive ? 'trialing' : 'expired',
    isPremium: isActive,
    trialEnd: claim.trial_end,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    subscriptionId: null,
    planName: 'DealGuard Pro (7-Day Trial)',
    amount: 399,
    hasUsedTrial: true,
  };
}

interface AppMetaTrialRecord {
  status: 'trialing' | 'cancelled';
  trial_start: string;
  trial_end: string;
  cancel_at_period_end: boolean;
}

interface AppMetaPaidRecord {
  status: 'created' | 'authenticated' | 'trialing' | 'active' | 'pending' | 'past_due' | 'halted' | 'cancelled' | 'completed' | 'expired';
  razorpay_subscription_id: string;
  razorpay_plan_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  updated_at?: string;
}

interface AppMetaPendingRzpRecord {
  subscription_id: string;
  plan_id: string;
  updated_at: string;
}

function hasAdminUserApi(db: any): boolean {
  return (
    typeof db?.auth?.admin?.getUserById === 'function' &&
    typeof db?.auth?.admin?.updateUserById === 'function'
  );
}

function formatAppMetaPaidStatus(
  paidSub: AppMetaPaidRecord | null | undefined,
  rzpCfg: { yearlyPlanId?: string }
): SubscriptionStatusResponse | null {
  if (!paidSub || !paidSub.razorpay_subscription_id) return null;

  const now = activeDeps.now();
  const periodEnd = paidSub.current_period_end ? new Date(paidSub.current_period_end) : null;
  const isYearlyPlan = Boolean(rzpCfg.yearlyPlanId && paidSub.razorpay_plan_id === rzpCfg.yearlyPlanId);
  const planName = isYearlyPlan ? 'DealGuard Pro (Yearly)' : 'DealGuard Pro (Monthly)';
  const amount = isYearlyPlan ? 3599 : 399;

  let computedState: SubscriptionAccessState = 'NO_SUBSCRIPTION';
  let isPremium = false;

  switch (paidSub.status) {
    case 'active':
      computedState = 'ACTIVE';
      isPremium = true;
      if (paidSub.cancel_at_period_end && periodEnd && now > periodEnd) {
        computedState = 'CANCELLED';
        isPremium = false;
      }
      break;
    case 'cancelled':
      computedState = 'CANCELLED';
      isPremium = Boolean(paidSub.cancel_at_period_end && periodEnd && now < periodEnd);
      break;
    case 'pending':
    case 'past_due':
    case 'halted':
      computedState = 'PAST_DUE';
      isPremium = false;
      break;
    case 'completed':
    case 'expired':
      computedState = 'EXPIRED';
      isPremium = false;
      break;
    case 'created':
    default:
      return null;
  }

  return {
    status: computedState,
    rawStatus: paidSub.status,
    isPremium,
    trialEnd: null,
    currentPeriodEnd: paidSub.current_period_end,
    cancelAtPeriodEnd: Boolean(paidSub.cancel_at_period_end),
    subscriptionId: paidSub.razorpay_subscription_id,
    planName,
    amount,
    hasUsedTrial: true,
  };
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
  const isActiveTrial = Number.isFinite(trialEndMs) && activeDeps.now().getTime() < trialEndMs;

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

function resolveAppMetaSubscriptionStatus(
  appMeta: Record<string, any> | null | undefined,
  rzpCfg: { yearlyPlanId?: string }
): SubscriptionStatusResponse {
  const meta = appMeta || {};
  const paidSub = meta.paid_subscription as AppMetaPaidRecord | undefined;
  const paidStatus = formatAppMetaPaidStatus(paidSub, rzpCfg);
  if (paidStatus && (paidStatus.isPremium || paidStatus.status !== 'NO_SUBSCRIPTION')) {
    return paidStatus;
  }
  const metaTrial = meta.cardless_trial as AppMetaTrialRecord | undefined;
  const hasUsed = Boolean(meta.has_used_trial || metaTrial?.trial_end || paidSub?.razorpay_subscription_id);
  return formatAppMetaTrialStatus(metaTrial, hasUsed);
}

async function getAppMetaTrialStatus(db: any, userId: string): Promise<SubscriptionStatusResponse | null> {
  if (!hasAdminUserApi(db)) return null;
  try {
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error || !data?.user) return null;
    const rzpCfg = activeDeps.getRazorpayConfig();
    return resolveAppMetaSubscriptionStatus(data.user.app_metadata, rzpCfg);
  } catch {
    return null;
  }
}

async function activateAppMetaTrial(
  db: any,
  userId: string,
  presetDates?: { trialStart: string; trialEnd: string }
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

  const now = activeDeps.now();
  const trialStart = presetDates?.trialStart || now.toISOString();
  const trialEnd = presetDates?.trialEnd || new Date(now.getTime() + TRIAL_DURATION_MS).toISOString();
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
    const nowMs = activeDeps.now().getTime();
    const cachedPeriodEnd = cached.currentPeriodEnd ? new Date(cached.currentPeriodEnd).getTime() : null;
    const cachedTrialEnd = cached.trialEnd ? new Date(cached.trialEnd).getTime() : null;
    const effectiveEnd = cachedPeriodEnd || cachedTrialEnd;

    // Strictly read-only evaluation (never mutates stored trial dates)
    if (cached.status === 'TRIALING' && cachedTrialEnd !== null && nowMs >= cachedTrialEnd) {
      return {
        ...cached,
        status: 'EXPIRED',
        rawStatus: 'expired',
        isPremium: false,
        hasUsedTrial: true,
      };
    }

    if (cached.status === 'CANCELLED') {
      if (cached.cancelAtPeriodEnd && effectiveEnd && nowMs < effectiveEnd) {
        return { ...cached, isPremium: true };
      }
      return { ...cached, isPremium: false };
    }

    if (cached.status === 'ACTIVE' && cached.cancelAtPeriodEnd && cachedPeriodEnd && nowMs >= cachedPeriodEnd) {
      return {
        ...cached,
        status: 'EXPIRED',
        rawStatus: 'expired',
        isPremium: false,
        hasUsedTrial: true,
      };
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
  const now = activeDeps.now();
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
  userEmail?: string
): Promise<{ success: boolean; subscription: SubscriptionStatusResponse; alreadyActive?: boolean }> {
  if (!userId) {
    throw new SubscriptionServiceError(401, 'UNAUTHORIZED', 'User authentication required.');
  }
  assertConfiguredInProduction();

  const initialEmailNormalized = normalizeEmailForTrialClaim(userEmail);
  const lockKey = initialEmailNormalized ? `email:${initialEmailNormalized}` : `user:${userId}`;

  const inFlight = trialActivationLocks.get(userId) || trialActivationLocks.get(lockKey);
  if (inFlight) {
    const firstResult = await inFlight;
    if (firstResult?.subscription) {
      // Only return alreadyActive to the same user; a different account sharing the normalized email is rejected.
      if (firstResult.__ownerUserId === userId) {
        return {
          success: true,
          alreadyActive: true,
          subscription: firstResult.subscription,
        };
      }
      throw new SubscriptionServiceError(
        400,
        'TRIAL_ALREADY_USED',
        'A 7-day free trial has already been used for this email address.'
      );
    }
  }

  const run = async (): Promise<{
    success: boolean;
    subscription: SubscriptionStatusResponse;
    alreadyActive?: boolean;
    __ownerUserId?: string;
  }> => {
    const now = activeDeps.now();
    const nowMs = now.getTime();

    if (!activeDeps.isSupabaseConfigured()) {
      const cachedUserSub = serverSubscriptionStore.get(userId);
      if (cachedUserSub?.isPremium && cachedUserSub.status === 'ACTIVE') {
        return { success: true, alreadyActive: true, subscription: cachedUserSub, __ownerUserId: userId };
      }
      if (cachedUserSub?.trialEnd) {
        const trialEndMs = new Date(cachedUserSub.trialEnd).getTime();
        if (Number.isFinite(trialEndMs) && nowMs < trialEndMs && cachedUserSub.status === 'TRIALING') {
          return { success: true, alreadyActive: true, subscription: cachedUserSub, __ownerUserId: userId };
        }
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }
      if (cachedUserSub?.hasUsedTrial) {
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }
      if (initialEmailNormalized) {
        const existingEmailClaim = localTrialClaimsByEmail.get(initialEmailNormalized);
        if (existingEmailClaim) {
          if (existingEmailClaim.user_id === userId && nowMs < new Date(existingEmailClaim.trial_end).getTime()) {
            return {
              success: true,
              alreadyActive: true,
              subscription: formatTrialClaimResponse({
                user_id: existingEmailClaim.user_id,
                email_normalized: initialEmailNormalized,
                claimed_at: existingEmailClaim.claimed_at,
                trial_end: existingEmailClaim.trial_end,
              }),
              __ownerUserId: userId,
            };
          }
          throw new SubscriptionServiceError(
            400,
            'TRIAL_ALREADY_USED',
            'A 7-day free trial has already been used for this email address.'
          );
        }
      }

      const trialStart = now.toISOString();
      const trialEnd = new Date(nowMs + TRIAL_DURATION_MS).toISOString();
      if (initialEmailNormalized) {
        localTrialClaimsByEmail.set(initialEmailNormalized, {
          user_id: userId,
          claimed_at: trialStart,
          trial_end: trialEnd,
        });
      }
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
      return { success: true, subscription: verifiedState, __ownerUserId: userId };
    }

    const db = activeDeps.getSupabaseAdmin();

    // 1. Read existing subscription row first (never writes)
    const { data: existingSub, error: subReadErr } = await execMaybeSingle(() =>
      db.from('subscriptions').select('*').eq('user_id', userId)
    );

    const subscriptionsTableMissing = Boolean(
      subReadErr && isMissingSchemaTableError(subReadErr, 'subscriptions')
    );

    if (subReadErr && !(subscriptionsTableMissing && hasAdminUserApi(db))) {
      throw mapSubscriptionDbError(
        'activateCardlessTrial.subscriptions.select',
        subReadErr,
        'Unable to verify trial eligibility right now. Please try again shortly.'
      );
    }

    // If an existing subscription row already covers this user, NEVER write new trial dates
    if (existingSub) {
      const trialEndMs = existingSub.trial_end ? new Date(existingSub.trial_end).getTime() : 0;
      const periodEndMs = existingSub.current_period_end
        ? new Date(existingSub.current_period_end).getTime()
        : 0;

      if (existingSub.status === 'active' && (!existingSub.cancel_at_period_end || periodEndMs > nowMs)) {
        const currentStatus = await getSubscriptionStatus(userId);
        return { success: true, alreadyActive: true, subscription: currentStatus, __ownerUserId: userId };
      }

      if (['trialing', 'authenticated'].includes(existingSub.status) && nowMs < trialEndMs) {
        const currentStatus = await getSubscriptionStatus(userId);
        return { success: true, alreadyActive: true, subscription: currentStatus, __ownerUserId: userId };
      }

      if (existingSub.trial_start || existingSub.trial_end || existingSub.status === 'trialing') {
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }
    }

    // 2. Resolve email & check durable trial_claims ledger (cross-account & post-delete protection)
    const resolvedEmail = await resolveUserEmailForTrial(db, userId, userEmail);
    const emailNormalized =
      normalizeEmailForTrialClaim(resolvedEmail) || `unknown+${userId}@invalid.local`;

    const existingClaimRes = await lookupTrialClaim(db, userId, emailNormalized);
    const claimsTableMissing = existingClaimRes.tableMissing;

    if (existingClaimRes.claim) {
      const claim = existingClaimRes.claim;
      const claimEndMs = new Date(claim.trial_end).getTime();
      if (claim.user_id === userId && Number.isFinite(claimEndMs) && nowMs < claimEndMs) {
        const currentStatus = subscriptionsTableMissing
          ? (await getAppMetaTrialStatus(db, userId)) || formatTrialClaimResponse(claim)
          : await getSubscriptionStatus(userId);
        return {
          success: true,
          alreadyActive: true,
          subscription: currentStatus.trialEnd ? currentStatus : formatTrialClaimResponse(claim),
          __ownerUserId: userId,
        };
      }
      throw new SubscriptionServiceError(
        400,
        'TRIAL_ALREADY_USED',
        claim.user_id === userId
          ? 'A 7-day free trial has already been used for this account.'
          : 'A 7-day free trial has already been used for this email address.'
      );
    }

    // 3. Check profile has_used_trial flag (when subscriptions table exists)
    if (!subscriptionsTableMissing) {
      const profileUsedTrial = await readProfileTrialUsed(
        db,
        userId,
        'Unable to verify trial eligibility right now. Please try again shortly.'
      );
      if (profileUsedTrial) {
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }
    }

    // If subscriptions table is missing, check app_metadata fallback before claiming
    if (subscriptionsTableMissing) {
      console.warn(
        '[DealGuard DB Warning] public.subscriptions table not found; activating cardless trial in server-only auth app_metadata.'
      );
      const existingMetaStatus = await getAppMetaTrialStatus(db, userId);
      if (existingMetaStatus?.status === 'TRIALING' && existingMetaStatus.isPremium) {
        return { success: true, alreadyActive: true, subscription: existingMetaStatus, __ownerUserId: userId };
      }
      if (existingMetaStatus?.hasUsedTrial) {
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }
    }

    // 4. Compute exact 7 x 24h UTC trial window ONCE
    const trialStart = now.toISOString();
    const trialEnd = new Date(nowMs + TRIAL_DURATION_MS).toISOString();

    // 5. Atomically claim (user_id, email_normalized) BEFORE creating the trial record
    let insertedClaim = false;
    if (!claimsTableMissing) {
      const claimAttempt = await insertTrialClaimAtomic(db, {
        user_id: userId,
        email_normalized: emailNormalized,
        claimed_at: trialStart,
        trial_end: trialEnd,
      });

      if (claimAttempt.conflict) {
        // Another parallel request won the race — re-read the winning claim and never write new dates
        const raced = await lookupTrialClaim(db, userId, emailNormalized);
        if (
          raced.claim &&
          raced.claim.user_id === userId &&
          nowMs < new Date(raced.claim.trial_end).getTime()
        ) {
          const currentStatus = subscriptionsTableMissing
            ? (await getAppMetaTrialStatus(db, userId)) || formatTrialClaimResponse(raced.claim)
            : await getSubscriptionStatus(userId);
          return {
            success: true,
            alreadyActive: true,
            subscription: currentStatus.trialEnd ? currentStatus : formatTrialClaimResponse(raced.claim),
            __ownerUserId: userId,
          };
        }
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }

      insertedClaim = claimAttempt.inserted;
    }

    // 6. Write the trial record atomically (never overwriting an existing trial)
    if (subscriptionsTableMissing) {
      try {
        const metaRes = await activateAppMetaTrial(db, userId, { trialStart, trialEnd });
        return { ...metaRes, __ownerUserId: userId };
      } catch (err) {
        if (insertedClaim && !(err instanceof SubscriptionServiceError && err.code === 'TRIAL_ALREADY_USED')) {
          await releaseTrialClaimBestEffort(db, userId);
        }
        throw err;
      }
    }

    const subTable = db.from('subscriptions');
    let writeErr: any = null;

    if (existingSub && existingSub.status === 'created' && !existingSub.trial_start && !existingSub.trial_end) {
      // Existing pre-trial Razorpay draft row: conditionally set trial dates only if still unset
      const upd = await subTable
        .update({
          status: 'trialing',
          trial_start: trialStart,
          trial_end: trialEnd,
          cancel_at_period_end: false,
          updated_at: trialStart,
        })
        .eq('user_id', userId);
      writeErr = upd?.error || null;
    } else if (typeof subTable?.insert === 'function') {
      const ins = await subTable.insert({
        user_id: userId,
        razorpay_subscription_id: null,
        razorpay_plan_id: null,
        status: 'trialing',
        trial_start: trialStart,
        trial_end: trialEnd,
        cancel_at_period_end: false,
        updated_at: trialStart,
      });
      writeErr = ins?.error || null;
    } else {
      const ups = await subTable.upsert(
        {
          user_id: userId,
          razorpay_subscription_id: null,
          razorpay_plan_id: null,
          status: 'trialing',
          trial_start: trialStart,
          trial_end: trialEnd,
          cancel_at_period_end: false,
          updated_at: trialStart,
        },
        { onConflict: 'user_id' }
      );
      writeErr = ups?.error || null;
    }

    if (writeErr) {
      if (writeErr.code === '23505') {
        // Concurrent insert created the row first — re-read and honor original dates
        const { data: winner } = await execMaybeSingle(() =>
          db.from('subscriptions').select('*').eq('user_id', userId)
        );
        if (winner?.trial_end && nowMs < new Date(winner.trial_end).getTime()) {
          const currentStatus = await getSubscriptionStatus(userId);
          return { success: true, alreadyActive: true, subscription: currentStatus, __ownerUserId: userId };
        }
        throw new SubscriptionServiceError(
          400,
          'TRIAL_ALREADY_USED',
          'A 7-day free trial has already been used for this account.'
        );
      }

      if (insertedClaim) {
        await releaseTrialClaimBestEffort(db, userId);
      }
      throw mapSubscriptionDbError(
        'activateCardlessTrial.subscriptions.insert',
        writeErr,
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
      __ownerUserId: userId,
    };
  };

  const promise = run().finally(() => {
    trialActivationLocks.delete(userId);
    trialActivationLocks.delete(lockKey);
  });
  trialActivationLocks.set(userId, promise);
  trialActivationLocks.set(lockKey, promise);

  const result = await promise;
  const { __ownerUserId: _omit, ...publicResult } = result;
  return publicResult;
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
    let planInfo;
    let rzpConfig;
    try {
      planInfo = activeDeps.getPlanDetailsForCycle(cycle);
      rzpConfig = activeDeps.getRazorpayConfig();
    } catch (cfgErr: any) {
      if (cfgErr instanceof RazorpayApiError) {
        throw new SubscriptionServiceError(cfgErr.status, cfgErr.code, cfgErr.message);
      }
      throw cfgErr;
    }

    let useAppMetaStorage = false;
    let existingSub: any = null;
    let existingAppMeta: Record<string, any> = {};

    if (activeDeps.isSupabaseConfigured()) {
      const db = activeDeps.getSupabaseAdmin();
      const { data: subRow, error: readErr } = await execMaybeSingle(() =>
        db.from('subscriptions').select('*').eq('user_id', userId)
      );

      if (readErr) {
        if (isMissingSchemaTableError(readErr, 'subscriptions') && hasAdminUserApi(db)) {
          useAppMetaStorage = true;
          console.warn(
            '[DealGuard DB Warning] public.subscriptions table not found; using server-only auth app_metadata for paid subscription state.'
          );
        } else {
          throw mapSubscriptionDbError(
            'createPaidSubscription.subscriptions.select',
            readErr,
            'Unable to verify existing subscription right now. Please try again shortly.'
          );
        }
      } else {
        existingSub = subRow;
      }

      if (useAppMetaStorage) {
        const { data: userData, error: userReadErr } = await db.auth.admin.getUserById(userId);
        if (userReadErr || !userData?.user) {
          throw new SubscriptionServiceError(
            503,
            'DATABASE_UNAVAILABLE',
            'Unable to verify existing subscription right now. Please try again shortly.'
          );
        }
        existingAppMeta = userData.user.app_metadata || {};
        const paidSub = existingAppMeta.paid_subscription as AppMetaPaidRecord | undefined;
        const pendingSub = existingAppMeta.pending_razorpay_subscription as AppMetaPendingRzpRecord | undefined;

        if (paidSub) {
          const periodEndMs = paidSub.current_period_end ? new Date(paidSub.current_period_end).getTime() : 0;
          if (paidSub.status === 'active' && (!paidSub.cancel_at_period_end || periodEndMs > Date.now())) {
            throw new SubscriptionServiceError(
              409,
              'ALREADY_ACTIVE',
              'You already have an active DealGuard Pro subscription.'
            );
          }
        }

        if (pendingSub?.subscription_id) {
          let rzpExisting: RazorpaySubscriptionResponse;
          try {
            rzpExisting = await activeDeps.getRazorpaySubscription(pendingSub.subscription_id);
          } catch (err) {
            if (err instanceof RazorpayApiError && (err.status === 401 || err.code === 'RAZORPAY_AUTH_FAILED' || err.code === 'RAZORPAY_CONFIG_MISSING')) {
              throw new SubscriptionServiceError(err.status, err.code, err.message);
            }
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

          if (rzpExisting.status === 'created' && pendingSub.plan_id === planInfo.planId) {
            return {
              subscriptionId: pendingSub.subscription_id,
              keyId: rzpConfig.keyId,
              amount: planInfo.amount,
              currency: planInfo.currency,
              planName: planInfo.planName,
              billingCycle: cycle,
              reused: true,
            };
          }
        }
      } else if (existingSub) {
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

        const canReusePending =
          existingSub.razorpay_subscription_id &&
          (existingSub.status === 'created' ||
            existingSub.status === 'trialing' ||
            existingSub.status === 'authenticated');

        if (canReusePending && existingSub.razorpay_plan_id === planInfo.planId) {
          let rzpExisting: RazorpaySubscriptionResponse;
          try {
            rzpExisting = await activeDeps.getRazorpaySubscription(existingSub.razorpay_subscription_id);
          } catch (err) {
            if (err instanceof RazorpayApiError && (err.status === 401 || err.code === 'RAZORPAY_AUTH_FAILED' || err.code === 'RAZORPAY_CONFIG_MISSING')) {
              throw new SubscriptionServiceError(err.status, err.code, err.message);
            }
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
        } else if (canReusePending) {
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
            if (err instanceof RazorpayApiError && (err.status === 401 || err.code === 'RAZORPAY_AUTH_FAILED' || err.code === 'RAZORPAY_CONFIG_MISSING')) {
              throw new SubscriptionServiceError(err.status, err.code, err.message);
            }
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

    let rzpSubscription: RazorpaySubscriptionResponse;
    try {
      rzpSubscription = await activeDeps.createRazorpaySubscription({
        planId: planInfo.planId,
        totalCount: planInfo.totalCount,
        notes: {
          user_id: userId,
          email: userEmail,
          plan_cycle: cycle,
          upgrade: 'true',
        },
      });
    } catch (err) {
      if (err instanceof RazorpayApiError) {
        throw new SubscriptionServiceError(err.status, err.code, err.message);
      }
      throw err;
    }

    const periodStart = new Date().toISOString();

    if (activeDeps.isSupabaseConfigured()) {
      const db = activeDeps.getSupabaseAdmin();
      if (useAppMetaStorage) {
        const pendingRecord: AppMetaPendingRzpRecord = {
          subscription_id: rzpSubscription.id,
          plan_id: rzpSubscription.plan_id || planInfo.planId,
          updated_at: new Date().toISOString(),
        };
        const { error: metaUpdateErr } = await db.auth.admin.updateUserById(userId, {
          app_metadata: {
            ...existingAppMeta,
            pending_razorpay_subscription: pendingRecord,
          },
        });
        if (metaUpdateErr) {
          throw new SubscriptionServiceError(
            503,
            'DATABASE_UNAVAILABLE',
            'Unable to save subscription initialization right now. Please try again shortly.'
          );
        }
      } else {
        // Preserve active cardless trial status until checkout payment is verified
        const hasActiveTrialRow = Boolean(
          existingSub &&
            (existingSub.status === 'trialing' || existingSub.status === 'authenticated') &&
            existingSub.trial_end &&
            new Date(existingSub.trial_end).getTime() > Date.now()
        );

        const upsertPayload: Record<string, any> = {
          user_id: userId,
          razorpay_subscription_id: rzpSubscription.id,
          razorpay_plan_id: rzpSubscription.plan_id || planInfo.planId,
          status: hasActiveTrialRow ? existingSub.status : 'created',
          current_period_start: hasActiveTrialRow ? existingSub.current_period_start || null : periodStart,
          cancel_at_period_end: hasActiveTrialRow ? Boolean(existingSub.cancel_at_period_end) : false,
          updated_at: activeDeps.now().toISOString(),
        };
        // Always preserve historical trial dates so immutability trigger accepts updates
        if (existingSub?.trial_start) {
          upsertPayload.trial_start = existingSub.trial_start;
        }
        if (existingSub?.trial_end) {
          upsertPayload.trial_end = existingSub.trial_end;
        }

        const { error: upsertErr } = await db.from('subscriptions').upsert(upsertPayload, { onConflict: 'user_id' });

        if (upsertErr) {
          if (isMissingSchemaTableError(upsertErr, 'subscriptions') && hasAdminUserApi(db)) {
            const { data: userData } = await db.auth.admin.getUserById(userId);
            const appMeta = userData?.user?.app_metadata || {};
            const { error: metaUpdateErr } = await db.auth.admin.updateUserById(userId, {
              app_metadata: {
                ...appMeta,
                pending_razorpay_subscription: {
                  subscription_id: rzpSubscription.id,
                  plan_id: rzpSubscription.plan_id || planInfo.planId,
                  updated_at: new Date().toISOString(),
                },
              },
            });
            if (!metaUpdateErr) {
              return {
                subscriptionId: rzpSubscription.id,
                keyId: rzpConfig.keyId,
                amount: planInfo.amount,
                currency: planInfo.currency,
                planName: planInfo.planName,
                billingCycle: cycle,
              };
            }
          }
          throw mapSubscriptionDbError(
            'createPaidSubscription.subscriptions.upsert',
            upsertErr,
            'Unable to save subscription initialization right now. Please try again shortly.'
          );
        }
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

  // 2. Verify subscription ownership in Supabase (fail closed on DB errors; use app_metadata fallback if table missing)
  let existingPlanIdFromDb: string | null = null;
  let useAppMetaStorage = false;
  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    const { data: existingByRzpId, error: ownLookupErr } = await execMaybeSingle<{
      user_id: string;
      razorpay_plan_id?: string | null;
    }>(() =>
      db
        .from('subscriptions')
        .select('user_id, razorpay_plan_id')
        .eq('razorpay_subscription_id', subscriptionId)
    );

    if (ownLookupErr) {
      if (isMissingSchemaTableError(ownLookupErr, 'subscriptions') && hasAdminUserApi(db)) {
        useAppMetaStorage = true;
      } else {
        throw mapSubscriptionDbError(
          'verifySubscriptionAuthorization.subscriptions.select',
          ownLookupErr,
          'Unable to verify subscription ownership right now. Please try again shortly.'
        );
      }
    } else if (existingByRzpId && existingByRzpId.user_id !== userId) {
      throw new SubscriptionServiceError(
        403,
        'OWNERSHIP_MISMATCH',
        'Subscription ownership mismatch. This payment belongs to another account.'
      );
    } else {
      existingPlanIdFromDb = existingByRzpId?.razorpay_plan_id || null;
    }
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
  let existingAppMeta: Record<string, any> = {};

  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    if (useAppMetaStorage && hasAdminUserApi(db)) {
      const { data: userData } = await db.auth.admin.getUserById(userId);
      existingAppMeta = userData?.user?.app_metadata || {};
      if (!planId) {
        planId =
          existingAppMeta?.pending_razorpay_subscription?.plan_id ||
          existingAppMeta?.paid_subscription?.razorpay_plan_id ||
          null;
      }
    } else if (!planId) {
      const { data: existingDbSub, error: planReadErr } = await execMaybeSingle<{ razorpay_plan_id?: string | null }>(
        () => db.from('subscriptions').select('razorpay_plan_id').eq('user_id', userId)
      );
      if (planReadErr) {
        if (isMissingSchemaTableError(planReadErr, 'subscriptions') && hasAdminUserApi(db)) {
          useAppMetaStorage = true;
        } else {
          throw mapSubscriptionDbError(
            'verifySubscriptionAuthorization.plan.select',
            planReadErr,
            'Unable to verify subscription plan right now. Please try again shortly.'
          );
        }
      } else {
        planId = existingDbSub?.razorpay_plan_id || null;
      }
    }
  }
  if (!planId) {
    planId = rzpCfg.monthlyPlanId;
  }

  const isYearly = Boolean(rzpCfg.yearlyPlanId && planId === rzpCfg.yearlyPlanId);
  const currentPeriodStart = new Date().toISOString();
  const currentPeriodEnd = rzpSub.current_end
    ? new Date(rzpSub.current_end * 1000).toISOString()
    : new Date(Date.now() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();

  // 5. Persist ACTIVE state to Supabase or app_metadata fallback (fail closed if DB write fails)
  if (activeDeps.isSupabaseConfigured()) {
    const db = activeDeps.getSupabaseAdmin();
    if (useAppMetaStorage && hasAdminUserApi(db)) {
      const { pending_razorpay_subscription: _removedPending, ...restMeta } = existingAppMeta;
      const paidRecord: AppMetaPaidRecord = {
        status: 'active',
        razorpay_subscription_id: subscriptionId,
        razorpay_plan_id: planId || null,
        current_period_start: currentPeriodStart,
        current_period_end: currentPeriodEnd,
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      };
      const { error: metaUpdateErr } = await db.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...restMeta,
          has_used_trial: true,
          paid_subscription: paidRecord,
        },
      });
      if (metaUpdateErr) {
        throw new SubscriptionServiceError(
          503,
          'DATABASE_UNAVAILABLE',
          'Unable to record verified subscription right now. Please try again shortly.'
        );
      }
    } else {
      // Omit trial_start/trial_end so historical trial dates remain immutable
      const { error: updateError } = await db.from('subscriptions').upsert(
        {
          user_id: userId,
          razorpay_subscription_id: subscriptionId,
          razorpay_plan_id: planId,
          status: 'active',
          current_period_start: currentPeriodStart,
          current_period_end: currentPeriodEnd,
          cancel_at_period_end: false,
          updated_at: activeDeps.now().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (updateError) {
        if (isMissingSchemaTableError(updateError, 'subscriptions') && hasAdminUserApi(db)) {
          const { data: userData } = await db.auth.admin.getUserById(userId);
          const { pending_razorpay_subscription: _removedPending, ...restMeta } = userData?.user?.app_metadata || {};
          const { error: metaErr } = await db.auth.admin.updateUserById(userId, {
            app_metadata: {
              ...restMeta,
              has_used_trial: true,
              paid_subscription: {
                status: 'active',
                razorpay_subscription_id: subscriptionId,
                razorpay_plan_id: planId || null,
                current_period_start: currentPeriodStart,
                current_period_end: currentPeriodEnd,
                cancel_at_period_end: false,
                updated_at: new Date().toISOString(),
              },
            },
          });
          if (metaErr) {
            throw new SubscriptionServiceError(
              503,
              'DATABASE_UNAVAILABLE',
              'Unable to record verified subscription right now. Please try again shortly.'
            );
          }
        } else {
          throw mapSubscriptionDbError(
            'verifySubscriptionAuthorization.subscriptions.upsert',
            updateError,
            'Unable to record verified subscription right now. Please try again shortly.'
          );
        }
      }

      await markTrialUsedBestEffort(db, userId);
    }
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
        const paidSub = appMeta.paid_subscription as AppMetaPaidRecord | undefined;

        if (paidSub && paidSub.razorpay_subscription_id && paidSub.status === 'active') {
          try {
            await activeDeps.cancelRazorpaySubscription(paidSub.razorpay_subscription_id, true);
          } catch (rzpErr: any) {
            const msg = String(rzpErr?.message || '').toLowerCase();
            if (!msg.includes('already') && !msg.includes('cancelled')) {
              throw new SubscriptionServiceError(
                503,
                'PROVIDER_UNAVAILABLE',
                'Unable to cancel subscription with payment provider right now. Please try again shortly.'
              );
            }
          }
          const updatedPaid: AppMetaPaidRecord = {
            ...paidSub,
            cancel_at_period_end: true,
            updated_at: new Date().toISOString(),
          };
          await db.auth.admin.updateUserById(userId, {
            app_metadata: {
              ...appMeta,
              has_used_trial: true,
              paid_subscription: updatedPaid,
            },
          });
          const updatedState = formatAppMetaPaidStatus(updatedPaid, activeDeps.getRazorpayConfig())!;
          return {
            success: true,
            status: 'active',
            cancelAtPeriodEnd: true,
            isTrialCancelled: false,
            subscription: updatedState,
          };
        }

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
  const isStillWithinPeriod = effectiveEnd ? new Date(effectiveEnd).getTime() > activeDeps.now().getTime() : true;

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
