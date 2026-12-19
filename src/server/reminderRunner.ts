import {
  computeSuggestedFollowUpDate,
  hydrateDeal,
  isValidSingleEmail,
  parseDealNotesAndMeta,
  serializeDealNotesAndMeta,
} from '../lib/dealLifecycle.js';
import {
  buildBrandReminderEmail,
  buildCreatorReminderEmail,
  EmailDeliveryError,
  getEmailProviderConfig,
  hashEmailForLog,
  ReminderType,
  sendEmailViaResend,
} from './emailService.js';
import { getSubscriptionStatus } from './subscriptionService.js';
import { getSupabaseAdmin, isServerSupabaseConfigured } from './supabaseAdmin.js';
import type { DbDeal, ReminderFrequency } from '../types.js';

export interface RecipientRunCounts {
  sent: number;
  skipped: number;
  failed: number;
}

export interface ReminderRunSummary {
  ok: boolean;
  date: string;
  dealsScanned: number;
  creator: RecipientRunCounts;
  brand: RecipientRunCounts;
  totalSent: number;
  brandSkippedByReason?: Record<string, number>;
}

export interface EmailReminderLogRow {
  id?: string;
  deal_id: string;
  user_id: string;
  reminder_type: ReminderType;
  scheduled_for: string;
  recipient_type: 'creator' | 'brand';
  status: 'sent' | 'skipped' | 'failed';
  reason?: string | null;
  provider_message_id?: string | null;
  sent_at?: string | null;
}

export interface ReminderRunnerDeps {
  todayStr?: string;
  maxBrandEmailsPerRun?: number;
  maxBrandEmailsPerUserPerDay?: number;
  fromAddress?: string;
  appUrl?: string;
  unsubscribeSecret?: string;
  resendApiKey?: string;
  isSupabaseConfigured?: () => boolean;
  getSupabaseAdmin?: () => any;
  getSubscriptionStatus?: (userId: string) => Promise<{ isPremium: boolean }>;
  sendEmail?: (payload: any) => Promise<{ id: string }>;
}

let testDeps: ReminderRunnerDeps | null = null;

export function setReminderRunnerDepsForTesting(deps: ReminderRunnerDeps | null): void {
  testDeps = deps;
}

function diffUtcDays(laterDateStr: string, earlierDateStr: string): number {
  const later = Date.parse(`${laterDateStr.slice(0, 10)}T00:00:00Z`);
  const earlier = Date.parse(`${earlierDateStr.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(later) || !Number.isFinite(earlier)) return 0;
  return Math.floor((later - earlier) / (1000 * 60 * 60 * 24));
}

function getCadenceIntervalDays(freq: ReminderFrequency): number | null {
  switch (freq) {
    case 'once':
      return null;
    case 'every_3_days':
      return 3;
    case 'weekly':
      return 7;
    case 'biweekly':
      return 14;
    default:
      return 3;
  }
}

function cadenceAllowsRepeat(sentLogs: EmailReminderLogRow[], freq: ReminderFrequency, todayStr: string): boolean {
  if (sentLogs.length === 0) return true;
  const interval = getCadenceIntervalDays(freq);
  if (interval === null) return false;

  const latest = sentLogs.reduce<string>((max, row) => {
    const d = (row.scheduled_for || row.sent_at || '').slice(0, 10);
    return d > max ? d : max;
  }, '');

  if (!latest) return true;
  return diffUtcDays(todayStr, latest) >= interval;
}

function isDealClosedOrPaidForPaymentReminders(deal: DbDeal): boolean {
  if (deal.payment_status === 'paid') return true;
  if (deal.deal_status === 'cancelled' || deal.deal_status === 'completed') return true;
  if (
    deal.workflow_stage === 'cancelled' ||
    deal.workflow_stage === 'closed' ||
    deal.workflow_stage === 'renewed' ||
    deal.workflow_stage === 'paid'
  ) {
    return true;
  }
  return false;
}

export function evaluateDealReminderTriggers(
  deal: DbDeal,
  todayStr: string,
  creatorLogs: EmailReminderLogRow[],
  brandLogs: EmailReminderLogRow[]
): {
  creatorTriggers: ReminderType[];
  brandTriggers: Array<'payment_due_soon' | 'payment_overdue'>;
} {
  const cfg = deal.reminder_config;
  if (!cfg || !cfg.enabled || cfg.mode !== 'auto_email') {
    return { creatorTriggers: [], brandTriggers: [] };
  }

  const creatorTriggers: ReminderType[] = [];
  const brandTriggers: Array<'payment_due_soon' | 'payment_overdue'> = [];

  const paymentClosed = isDealClosedOrPaidForPaymentReminders(deal);

  // 1. Payment due soon
  if (!paymentClosed && deal.payment_due_date && deal.payment_due_date >= todayStr) {
    const presetDate = computeSuggestedFollowUpDate(deal.payment_due_date, cfg.timingPreset);
    const matchesPreset = presetDate === todayStr;
    const matchesDueDate = deal.payment_due_date === todayStr;

    const creatorSentDueSoon = creatorLogs.filter(
      (l) => l.reminder_type === 'payment_due_soon' && l.status === 'sent'
    );
    if (
      matchesPreset ||
      (matchesDueDate && cfg.frequency !== 'once' && cadenceAllowsRepeat(creatorSentDueSoon, cfg.frequency, todayStr))
    ) {
      creatorTriggers.push('payment_due_soon');
    }

    if (matchesPreset || (matchesDueDate && cfg.frequency !== 'once')) {
      brandTriggers.push('payment_due_soon');
    }
  }

  // 2. Payment overdue
  const isOverdue =
    !paymentClosed &&
    (deal.payment_status === 'overdue' ||
      (deal.payment_status === 'pending' &&
        Boolean(deal.payment_due_date) &&
        (deal.payment_due_date as string) < todayStr));

  if (isOverdue) {
    const creatorSentOverdue = creatorLogs.filter(
      (l) => l.reminder_type === 'payment_overdue' && l.status === 'sent'
    );
    if (cadenceAllowsRepeat(creatorSentOverdue, cfg.frequency, todayStr)) {
      creatorTriggers.push('payment_overdue');
    }

    if (cfg.brandSendOverdue === true && Boolean(deal.payment_due_date)) {
      const brandSentOverdue = brandLogs.filter(
        (l) => l.reminder_type === 'payment_overdue' && l.status === 'sent'
      );
      if (cadenceAllowsRepeat(brandSentOverdue, cfg.frequency, todayStr)) {
        brandTriggers.push('payment_overdue');
      }
    }
  }

  // 3. Usage rights expiring (CREATOR ONLY — never brand)
  if (
    deal.usage_type !== 'none' &&
    deal.usage_end_date &&
    deal.deal_status !== 'cancelled' &&
    deal.workflow_stage !== 'cancelled'
  ) {
    const daysLeft = diffUtcDays(deal.usage_end_date, todayStr);
    if (daysLeft >= 0 && daysLeft <= 7) {
      const creatorSentUsage = creatorLogs.filter(
        (l) => l.reminder_type === 'usage_expiring' && l.status === 'sent'
      );
      if (cadenceAllowsRepeat(creatorSentUsage, cfg.frequency, todayStr)) {
        creatorTriggers.push('usage_expiring');
      }
    }
  }

  // 4. Follow-up due (CREATOR ONLY — never brand)
  if (
    deal.follow_up_date &&
    deal.deal_status === 'active' &&
    deal.workflow_stage !== 'cancelled' &&
    deal.workflow_stage !== 'closed' &&
    deal.follow_up_date <= todayStr
  ) {
    const creatorSentFollowUp = creatorLogs.filter(
      (l) => l.reminder_type === 'follow_up' && l.status === 'sent'
    );
    if (cadenceAllowsRepeat(creatorSentFollowUp, cfg.frequency, todayStr)) {
      creatorTriggers.push('follow_up');
    }
  }

  return { creatorTriggers, brandTriggers };
}

async function resolveCreatorContact(
  db: any,
  userId: string,
  cache: Map<string, { name: string; email: string } | null>
): Promise<{ name: string; email: string } | null> {
  if (cache.has(userId)) {
    return cache.get(userId) || null;
  }

  let name = '';
  let email = '';

  try {
    const { data: profile } = await db
      .from('profiles')
      .select('full_name, email')
      .eq('user_id', userId)
      .maybeSingle();

    if (profile) {
      name = typeof profile.full_name === 'string' ? profile.full_name.trim() : '';
      email = typeof profile.email === 'string' ? profile.email.trim().toLowerCase() : '';
    }
  } catch {
    // Fallback to auth admin
  }

  if (!email && db?.auth?.admin?.getUserById) {
    try {
      const { data } = await db.auth.admin.getUserById(userId);
      const authUser = data?.user;
      if (authUser) {
        email = typeof authUser.email === 'string' ? authUser.email.trim().toLowerCase() : '';
        if (!name) {
          name =
            authUser.user_metadata?.full_name ||
            authUser.user_metadata?.name ||
            (email ? email.split('@')[0] : '') ||
            'Creator';
        }
      }
    } catch {
      // ignore
    }
  }

  if (!isValidSingleEmail(email)) {
    cache.set(userId, null);
    return null;
  }

  const resolved = { name: name || email.split('@')[0] || 'Creator', email };
  cache.set(userId, resolved);
  return resolved;
}

async function recordEmailLog(
  db: any,
  row: EmailReminderLogRow
): Promise<{ inserted: boolean; duplicate: boolean }> {
  try {
    const { error } = await db.from('email_reminder_log').insert({
      deal_id: row.deal_id,
      user_id: row.user_id,
      reminder_type: row.reminder_type,
      scheduled_for: row.scheduled_for,
      recipient_type: row.recipient_type,
      status: row.status,
      reason: row.reason || null,
      provider_message_id: row.provider_message_id || null,
      sent_at: row.sent_at || new Date().toISOString(),
    });

    if (error) {
      if (error.code === '23505') {
        return { inserted: false, duplicate: true };
      }
      return { inserted: false, duplicate: false };
    }
    return { inserted: true, duplicate: false };
  } catch {
    return { inserted: false, duplicate: false };
  }
}

async function persistDealLastEmailedTimestamp(
  db: any,
  deal: DbDeal,
  patch: { lastEmailedAt?: string; brandLastEmailedAt?: string }
): Promise<void> {
  try {
    const nextConfig = {
      ...(deal.reminder_config || {}),
      ...patch,
    };
    const { displayNotes, meta } = parseDealNotesAndMeta(deal.notes);
    const nextNotes = serializeDealNotesAndMeta(displayNotes, {
      ...meta,
      workflow_stage: deal.workflow_stage,
      reminder_config: nextConfig as any,
      history_log: deal.history_log,
      closed_at: deal.closed_at,
      closure_outcome: deal.closure_outcome,
      closure_note: deal.closure_note,
      renewed_from_deal_id: deal.renewed_from_deal_id,
    });

    const { error } = await db
      .from('deals')
      .update({
        reminder_config: nextConfig,
        notes: nextNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', deal.id)
      .eq('user_id', deal.user_id);

    if (error && (error.code === 'PGRST204' || error.code === '42703')) {
      await db
        .from('deals')
        .update({
          notes: nextNotes,
          updated_at: new Date().toISOString(),
        })
        .eq('id', deal.id)
        .eq('user_id', deal.user_id);
    }
  } catch {
    // Non-fatal metadata update
  }
}

export async function runAutomatedReminders(overrides?: ReminderRunnerDeps): Promise<ReminderRunSummary> {
  const deps = { ...testDeps, ...overrides };
  const todayStr = deps.todayStr || new Date().toISOString().split('T')[0];
  const maxBrandEmailsPerRun = deps.maxBrandEmailsPerRun ?? 100;
  const maxBrandEmailsPerUserPerDay = deps.maxBrandEmailsPerUserPerDay ?? 10;

  const summary: ReminderRunSummary = {
    ok: true,
    date: todayStr,
    dealsScanned: 0,
    creator: { sent: 0, skipped: 0, failed: 0 },
    brand: { sent: 0, skipped: 0, failed: 0 },
    totalSent: 0,
    brandSkippedByReason: {},
  };

  const recordBrandSkipCount = (reason: string) => {
    summary.brand.skipped += 1;
    if (!summary.brandSkippedByReason) {
      summary.brandSkippedByReason = {};
    }
    summary.brandSkippedByReason[reason] = (summary.brandSkippedByReason[reason] || 0) + 1;
  };

  const isConfiguredFn = deps.isSupabaseConfigured || isServerSupabaseConfigured;
  if (!isConfiguredFn()) {
    return summary;
  }

  const db = (deps.getSupabaseAdmin || getSupabaseAdmin)();
  const providerCfg = getEmailProviderConfig();
  const fromAddress = deps.fromAddress || providerCfg.fromAddress;
  const appUrl = deps.appUrl || providerCfg.appUrl;
  const resendApiKey = deps.resendApiKey || providerCfg.resendApiKey;
  const sendEmailFn =
    deps.sendEmail ||
    ((payload: any) => sendEmailViaResend(payload, { apiKey: resendApiKey }));
  const getSubStatusFn = deps.getSubscriptionStatus || getSubscriptionStatus;

  const { data: rawDeals, error: dealsErr } = await db
    .from('deals')
    .select('*')
    .neq('deal_status', 'cancelled');

  if (dealsErr || !Array.isArray(rawDeals)) {
    throw new Error(dealsErr?.message || 'Failed to query deals for reminder run.');
  }

  const subscriptionCache = new Map<string, boolean>();
  const creatorContactCache = new Map<string, { name: string; email: string } | null>();
  const suppressionCache = new Map<string, boolean>();

  // Cross-deal abuse limits state:
  // 1) Max 10 brand emails per user per day (brand_user_daily_cap)
  // 2) Max 1 brand email per recipient address per 3 days across all deals (brand_recipient_3_day_cooldown)
  const dealIdToBrandEmail = new Map<string, string>();
  const brandSentCountByUserToday = new Map<string, number>();
  const latestBrandSentByRecipient = new Map<string, string>();
  const seenSentLogKeys = new Set<string>();
  const seenConfigTodayDeals = new Set<string>();
  const logsByDealId = new Map<string, EmailReminderLogRow[]>();

  const registerBrandSentRow = (row: EmailReminderLogRow) => {
    if (row.recipient_type !== 'brand' || row.status !== 'sent') return;
    const sentDate = String(row.scheduled_for || row.sent_at || '').slice(0, 10);
    if (!sentDate) return;

    const dedupeKey = `${row.deal_id}|${row.reminder_type}|${sentDate}`;
    if (!seenSentLogKeys.has(dedupeKey)) {
      seenSentLogKeys.add(dedupeKey);
      if (sentDate === todayStr && row.user_id) {
        brandSentCountByUserToday.set(
          row.user_id,
          (brandSentCountByUserToday.get(row.user_id) || 0) + 1
        );
      }
    }

    const recipientEmail = dealIdToBrandEmail.get(row.deal_id);
    if (recipientEmail) {
      const prev = latestBrandSentByRecipient.get(recipientEmail) || '';
      if (sentDate > prev) {
        latestBrandSentByRecipient.set(recipientEmail, sentDate);
      }
    }
  };

  const hydratedDeals = (rawDeals as DbDeal[]).map((rawDeal) => hydrateDeal(rawDeal, todayStr));
  for (const deal of hydratedDeals) {
    const email = (deal.reminder_config?.brandContactEmail || '').trim().toLowerCase();
    if (isValidSingleEmail(email)) {
      dealIdToBrandEmail.set(deal.id, email);
    }
    const lastFromCfg = deal.reminder_config?.brandLastEmailedAt
      ? String(deal.reminder_config.brandLastEmailedAt).slice(0, 10)
      : '';
    if (lastFromCfg) {
      if (isValidSingleEmail(email)) {
        const prev = latestBrandSentByRecipient.get(email) || '';
        if (lastFromCfg > prev) {
          latestBrandSentByRecipient.set(email, lastFromCfg);
        }
      }
      if (lastFromCfg === todayStr && deal.user_id && !seenConfigTodayDeals.has(deal.id)) {
        seenConfigTodayDeals.add(deal.id);
      }
    }
  }

  // Best-effort global preload of sent brand logs (covers cancelled/non-auto deals too)
  try {
    const q = db.from('email_reminder_log').select('*');
    if (q && typeof q.eq === 'function') {
      const q2 = q.eq('recipient_type', 'brand');
      if (q2 && typeof q2.eq === 'function') {
        const { data: allSentBrandLogs } = await q2.eq('status', 'sent');
        if (Array.isArray(allSentBrandLogs)) {
          for (const row of allSentBrandLogs as EmailReminderLogRow[]) {
            registerBrandSentRow(row);
          }
        }
      }
    }
  } catch {
    // Fallback to per-deal preload below
  }

  // Preload existing logs for all eligible auto_email deals so earlier deals see later deals' logs
  for (const deal of hydratedDeals) {
    const cfg = deal.reminder_config;
    if (!cfg || !cfg.enabled || cfg.mode !== 'auto_email') continue;
    let existingLogs: EmailReminderLogRow[] = [];
    try {
      const { data: logRows } = await db
        .from('email_reminder_log')
        .select('*')
        .eq('deal_id', deal.id);
      if (Array.isArray(logRows)) {
        existingLogs = logRows as EmailReminderLogRow[];
      }
    } catch {
      existingLogs = [];
    }
    logsByDealId.set(deal.id, existingLogs);
    for (const row of existingLogs) {
      registerBrandSentRow(row);
    }
  }

  // Count config-based same-day sends when no log row was already counted for that deal today
  for (const deal of hydratedDeals) {
    if (!seenConfigTodayDeals.has(deal.id)) continue;
    const hasTodayLog = Array.from(seenSentLogKeys).some((k) => {
      const [dealId, , d] = k.split('|');
      return dealId === deal.id && d === todayStr;
    });
    if (!hasTodayLog && deal.user_id) {
      brandSentCountByUserToday.set(
        deal.user_id,
        (brandSentCountByUserToday.get(deal.user_id) || 0) + 1
      );
    }
  }

  const checkSuppressed = async (brandEmail: string): Promise<boolean> => {
    const normalized = brandEmail.trim().toLowerCase();
    if (suppressionCache.has(normalized)) {
      return suppressionCache.get(normalized)!;
    }
    try {
      const { data } = await db
        .from('email_suppression')
        .select('email')
        .eq('email', normalized)
        .maybeSingle();
      const suppressed = Boolean(data?.email);
      suppressionCache.set(normalized, suppressed);
      return suppressed;
    } catch {
      return false;
    }
  };

  for (const deal of hydratedDeals) {
    const cfg = deal.reminder_config;
    if (!cfg || !cfg.enabled || cfg.mode !== 'auto_email') {
      continue;
    }

    summary.dealsScanned += 1;

    // Respect subscription gate per user
    let isPremium = subscriptionCache.get(deal.user_id);
    if (isPremium === undefined) {
      try {
        const sub = await getSubStatusFn(deal.user_id);
        isPremium = Boolean(sub?.isPremium);
      } catch {
        isPremium = false;
      }
      subscriptionCache.set(deal.user_id, isPremium);
    }

    if (!isPremium) {
      summary.creator.skipped += 1;
      continue;
    }

    const creator = await resolveCreatorContact(db, deal.user_id, creatorContactCache);
    if (!creator) {
      summary.creator.skipped += 1;
      continue;
    }

    // Retrieve preloaded existing logs for this deal
    const existingLogs: EmailReminderLogRow[] = logsByDealId.get(deal.id) || [];

    const creatorLogs = existingLogs.filter((l) => (l.recipient_type || 'creator') === 'creator');
    const brandLogs = existingLogs.filter((l) => l.recipient_type === 'brand');

    const { creatorTriggers, brandTriggers } = evaluateDealReminderTriggers(
      deal,
      todayStr,
      creatorLogs,
      brandLogs
    );

    // Pre-check whether a brand email is eligible for this deal on this run
    const validateBrandSendEligibility = async (
      reminderType: 'payment_due_soon' | 'payment_overdue'
    ): Promise<{
      eligible: boolean;
      skipReason?: string;
      brandEmail?: string;
    }> => {
      if (isDealClosedOrPaidForPaymentReminders(deal) || !deal.payment_due_date) {
        return { eligible: false };
      }
      if (!cfg.emailBrandContact || !cfg.brandConsentConfirmed) {
        return { eligible: false };
      }

      const candidateEmail = (cfg.brandContactEmail || '').trim().toLowerCase();
      if (!isValidSingleEmail(candidateEmail)) {
        return { eligible: false };
      }

      // Already logged today for (deal_id, reminder_type, todayStr, 'brand')
      const alreadyToday = brandLogs.some(
        (l) =>
          l.reminder_type === reminderType &&
          String(l.scheduled_for || '').slice(0, 10) === todayStr
      );
      if (alreadyToday) {
        return { eligible: false };
      }

      // Stop retrying address for this deal if a prior permanent failure / bounce was recorded
      const addrHash = hashEmailForLog(candidateEmail);
      const previouslyRejected = brandLogs.some(
        (l) =>
          l.status === 'failed' &&
          typeof l.reason === 'string' &&
          l.reason.includes(`no_retry:${addrHash}`)
      );
      if (previouslyRejected) {
        return { eligible: false, skipReason: `no_retry:${addrHash}`, brandEmail: candidateEmail };
      }

      // Suppression check BEFORE every brand send
      if (await checkSuppressed(candidateEmail)) {
        return { eligible: false, skipReason: 'suppressed', brandEmail: candidateEmail };
      }

      // Global cap per run
      if (summary.brand.sent >= maxBrandEmailsPerRun) {
        return { eligible: false, skipReason: 'global_run_cap', brandEmail: candidateEmail };
      }

      // Per-user daily cap: max 10 brand emails per user per day
      if ((brandSentCountByUserToday.get(deal.user_id) || 0) >= maxBrandEmailsPerUserPerDay) {
        return { eligible: false, skipReason: 'brand_user_daily_cap', brandEmail: candidateEmail };
      }

      // Per-deal cooldown: max 1 brand email per deal per 3 days
      const sentBrandLogs = brandLogs.filter((l) => l.status === 'sent');
      const lastBrandDateFromLogs = sentBrandLogs.reduce<string>((max, row) => {
        const d = String(row.scheduled_for || row.sent_at || '').slice(0, 10);
        return d > max ? d : max;
      }, '');
      const lastBrandDateFromConfig = cfg.brandLastEmailedAt
        ? String(cfg.brandLastEmailedAt).slice(0, 10)
        : '';
      const lastBrandDate =
        lastBrandDateFromLogs > lastBrandDateFromConfig
          ? lastBrandDateFromLogs
          : lastBrandDateFromConfig;

      if (lastBrandDate && diffUtcDays(todayStr, lastBrandDate) < 3) {
        return { eligible: false, skipReason: 'brand_3_day_cooldown', brandEmail: candidateEmail };
      }

      // Cross-deal per-recipient cooldown: max 1 brand email per recipient address per 3 days
      const lastRecipientDate = latestBrandSentByRecipient.get(candidateEmail) || '';
      if (lastRecipientDate && diffUtcDays(todayStr, lastRecipientDate) < 3) {
        return {
          eligible: false,
          skipReason: 'brand_recipient_3_day_cooldown',
          brandEmail: candidateEmail,
        };
      }

      // Per-deal per reminder_type cap: max 3 brand emails total
      const sentForTypeCount = sentBrandLogs.filter(
        (l) => l.reminder_type === reminderType
      ).length;
      if (sentForTypeCount >= 3) {
        return { eligible: false, skipReason: 'brand_type_cap_reached', brandEmail: candidateEmail };
      }

      return { eligible: true, brandEmail: candidateEmail };
    };

    const brandEligibilityByType = new Map<
      'payment_due_soon' | 'payment_overdue',
      { eligible: boolean; skipReason?: string; brandEmail?: string }
    >();

    for (const bt of brandTriggers) {
      brandEligibilityByType.set(bt, await validateBrandSendEligibility(bt));
    }

    // Determine if creator email should mention brand reminder
    const hasPendingEligibleBrandSend = Array.from(brandEligibilityByType.values()).some(
      (v) => v.eligible
    );
    const brandDisplayLabel = hasPendingEligibleBrandSend
      ? cfg.brandContactName?.trim() || cfg.brandContactEmail?.trim() || null
      : null;

    // 1. Send CREATOR reminders independently
    for (const reminderType of creatorTriggers) {
      const alreadyLoggedCreator = creatorLogs.some(
        (l) =>
          l.reminder_type === reminderType &&
          String(l.scheduled_for || '').slice(0, 10) === todayStr
      );
      if (alreadyLoggedCreator) {
        continue;
      }

      const isPaymentTrigger =
        reminderType === 'payment_due_soon' || reminderType === 'payment_overdue';

      try {
        const emailPayload = buildCreatorReminderEmail({
          deal,
          reminderType,
          creatorName: creator.name,
          creatorEmail: creator.email,
          fromAddress,
          alsoEmailedBrandLabel: isPaymentTrigger ? brandDisplayLabel : null,
          appUrl,
        });

        const sent = await sendEmailFn(emailPayload);
        const logRes = await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'creator',
          status: 'sent',
          provider_message_id: sent.id,
        });

        if (logRes.duplicate) {
          summary.creator.skipped += 1;
        } else {
          summary.creator.sent += 1;
          summary.totalSent += 1;
          creatorLogs.push({
            deal_id: deal.id,
            user_id: deal.user_id,
            reminder_type: reminderType,
            scheduled_for: todayStr,
            recipient_type: 'creator',
            status: 'sent',
          });
          await persistDealLastEmailedTimestamp(db, deal, {
            lastEmailedAt: new Date().toISOString(),
          });
        }
      } catch (err: any) {
        summary.creator.failed += 1;
        await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'creator',
          status: 'failed',
          reason: String(err?.code || err?.message || 'send_failed').slice(0, 120),
        });
        console.warn(`[DealGuard Cron] Creator reminder failed for deal=${deal.id}`);
      }
    }

    // 2. Send BRAND reminders independently (never blocked by creator success/failure)
    let brandSentOnThisDealInRun = false;
    for (const reminderType of brandTriggers) {
      const check = brandEligibilityByType.get(reminderType);
      if (!check) continue;

      if (!check.eligible) {
        if (check.skipReason === 'suppressed') {
          const logRes = await recordEmailLog(db, {
            deal_id: deal.id,
            user_id: deal.user_id,
            reminder_type: reminderType,
            scheduled_for: todayStr,
            recipient_type: 'brand',
            status: 'skipped',
            reason: 'suppressed',
          });
          if (logRes.inserted) {
            recordBrandSkipCount('suppressed');
          }
        } else if (check.skipReason && !check.skipReason.startsWith('no_retry:')) {
          const logRes = await recordEmailLog(db, {
            deal_id: deal.id,
            user_id: deal.user_id,
            reminder_type: reminderType,
            scheduled_for: todayStr,
            recipient_type: 'brand',
            status: 'skipped',
            reason: check.skipReason,
          });
          if (logRes.inserted) {
            recordBrandSkipCount(check.skipReason);
          }
        }
        continue;
      }

      // Enforce max 1 brand email per deal within the same cron run too
      if (brandSentOnThisDealInRun) {
        const logRes = await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'brand',
          status: 'skipped',
          reason: 'brand_3_day_cooldown',
        });
        if (logRes.inserted) {
          recordBrandSkipCount('brand_3_day_cooldown');
        }
        continue;
      }

      if (summary.brand.sent >= maxBrandEmailsPerRun) {
        const logRes = await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'brand',
          status: 'skipped',
          reason: 'global_run_cap',
        });
        if (logRes.inserted) {
          recordBrandSkipCount('global_run_cap');
        }
        continue;
      }

      if ((brandSentCountByUserToday.get(deal.user_id) || 0) >= maxBrandEmailsPerUserPerDay) {
        const logRes = await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'brand',
          status: 'skipped',
          reason: 'brand_user_daily_cap',
        });
        if (logRes.inserted) {
          recordBrandSkipCount('brand_user_daily_cap');
        }
        continue;
      }

      if (check.brandEmail) {
        const latestForAddr = latestBrandSentByRecipient.get(check.brandEmail) || '';
        if (latestForAddr && diffUtcDays(todayStr, latestForAddr) < 3) {
          const logRes = await recordEmailLog(db, {
            deal_id: deal.id,
            user_id: deal.user_id,
            reminder_type: reminderType,
            scheduled_for: todayStr,
            recipient_type: 'brand',
            status: 'skipped',
            reason: 'brand_recipient_3_day_cooldown',
          });
          if (logRes.inserted) {
            recordBrandSkipCount('brand_recipient_3_day_cooldown');
          }
          continue;
        }
      }

      try {
        const brandPayload = buildBrandReminderEmail({
          deal,
          reminderType,
          creatorName: creator.name,
          creatorEmail: creator.email,
          fromAddress,
          appUrl,
          unsubscribeSecret: deps.unsubscribeSecret,
        });

        const sent = await sendEmailFn(brandPayload);
        const nowIso = new Date().toISOString();
        const logRes = await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'brand',
          status: 'sent',
          provider_message_id: sent.id,
          sent_at: nowIso,
        });

        if (logRes.duplicate) {
          recordBrandSkipCount('duplicate');
        } else {
          brandSentOnThisDealInRun = true;
          summary.brand.sent += 1;
          summary.totalSent += 1;
          const sentLogRow: EmailReminderLogRow = {
            deal_id: deal.id,
            user_id: deal.user_id,
            reminder_type: reminderType,
            scheduled_for: todayStr,
            recipient_type: 'brand',
            status: 'sent',
            sent_at: nowIso,
          };
          brandLogs.push(sentLogRow);
          registerBrandSentRow(sentLogRow);
          await persistDealLastEmailedTimestamp(db, deal, {
            brandLastEmailedAt: nowIso,
          });
        }
      } catch (err: any) {
        summary.brand.failed += 1;
        const addrHash = check.brandEmail ? hashEmailForLog(check.brandEmail) : 'unknown';
        const errMsg = String(err?.message || '');
        const isPermanent =
          err instanceof EmailDeliveryError
            ? err.permanent
            : Boolean(err?.permanent) ||
              err?.status === 400 ||
              err?.status === 422 ||
              /bounce|suppressed|invalid|rejected/i.test(errMsg);
        const reason = isPermanent
          ? `no_retry:${addrHash}:${String(err?.code || 'rejected').slice(0, 60)}`
          : `send_failed:${String(err?.code || 'error').slice(0, 60)}`;

        await recordEmailLog(db, {
          deal_id: deal.id,
          user_id: deal.user_id,
          reminder_type: reminderType,
          scheduled_for: todayStr,
          recipient_type: 'brand',
          status: 'failed',
          reason,
        });
        // Log only deal ID and failure category — never log brand email address or body
        console.warn(
          `[DealGuard Cron] Brand reminder failed for deal=${deal.id} permanent=${isPermanent}`
        );
      }
    }
  }

  console.info(
    `[DealGuard Cron] date=${summary.date} scanned=${summary.dealsScanned} creator_sent=${summary.creator.sent} brand_sent=${summary.brand.sent} brand_skipped=${summary.brand.skipped}`
  );

  return summary;
}
