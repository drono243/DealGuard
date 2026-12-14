import type {
  DbDeal,
  DealClosureOutcome,
  DealHistoryEvent,
  DealStatus,
  ReminderConfig,
  ReminderDeliveryMethod,
  ReminderFrequency,
  ReminderMode,
  ReminderTimingPreset,
  WorkflowStage,
} from '../types';

const META_OPEN = '\n\n<!--DG_META:';
const META_CLOSE = ':DG_META-->';
const META_REGEX = /\s*<!--DG_META:([\s\S]*?):DG_META-->\s*$/;

export interface DealLifecycleMeta {
  workflow_stage?: WorkflowStage;
  reminder_config?: ReminderConfig;
  history_log?: DealHistoryEvent[];
  closed_at?: string | null;
  closure_outcome?: DealClosureOutcome | null;
  closure_note?: string | null;
  renewed_from_deal_id?: string | null;
}

export const DEFAULT_REMINDER_CONFIG: ReminderConfig = {
  enabled: true,
  timingPreset: '3_days_before',
  deliveryMethod: 'in_app_email_draft',
  frequency: 'every_3_days',
  mode: 'draft_only',
  lastPreparedAt: null,
  lastEmailedAt: null,
  emailBrandContact: false,
  brandContactName: '',
  brandContactEmail: '',
  brandConsentConfirmed: false,
  brandSendOverdue: false,
  brandReminderNote: '',
  brandLastEmailedAt: null,
};

export const WORKFLOW_STAGE_LABELS: Record<WorkflowStage, string> = {
  draft: 'Draft',
  active: 'Active',
  delivered: 'Delivered',
  invoice_sent: 'Invoice Sent',
  overdue: 'Overdue',
  paid: 'Paid',
  rights_expiring: 'Rights Expiring',
  renewed: 'Renewed',
  closed: 'Closed / Archived',
  cancelled: 'Cancelled',
};

export const REMINDER_TIMING_LABELS: Record<ReminderTimingPreset, string> = {
  on_due_date: 'On due date',
  '3_days_before': '3 days before due',
  '7_days_before': '7 days before due',
  '14_days_before': '14 days before due',
};

export const REMINDER_DELIVERY_LABELS: Record<ReminderDeliveryMethod, string> = {
  in_app_email_draft: 'In-app & Email Draft',
  email_draft: 'Email Draft Only',
  whatsapp_dm_draft: 'WhatsApp / DM Draft',
};

export const REMINDER_FREQUENCY_LABELS: Record<ReminderFrequency, string> = {
  once: 'Once',
  every_3_days: 'Every 3 days',
  weekly: 'Weekly',
  biweekly: 'Bi-weekly',
};

export const REMINDER_MODE_LABELS: Record<ReminderMode, string> = {
  draft_only: 'Prepare draft only',
  scheduled_alert: 'Scheduled dashboard alert',
  auto_email: 'Send email reminders automatically',
};

const STRICT_SINGLE_EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function isValidSingleEmail(raw?: unknown): boolean {
  if (typeof raw !== 'string') return false;
  if (/[\r\n\0\t,;<>]/.test(raw)) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (/\s/.test(trimmed)) return false;
  if ((trimmed.match(/@/g) || []).length !== 1) return false;
  return STRICT_SINGLE_EMAIL_REGEX.test(trimmed);
}

export function normalizeBrandContactEmail(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  if (/[\r\n\0\t,;<>]/.test(raw)) return '';
  const cleaned = raw.trim().toLowerCase().slice(0, 254);
  return isValidSingleEmail(cleaned) ? cleaned : '';
}

export function normalizeBrandContactName(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\r\n\t\x00-\x1F\x7F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function normalizeBrandReminderNote(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, 300);
}

export function createHistoryEvent(
  type: DealHistoryEvent['type'],
  summary: string,
  at: string = new Date().toISOString()
): DealHistoryEvent {
  return {
    id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    at,
    type,
    summary: summary.slice(0, 220),
  };
}

export function normalizeReminderConfig(raw?: Partial<ReminderConfig> | null): ReminderConfig {
  const validTiming: ReminderTimingPreset[] = [
    'on_due_date',
    '3_days_before',
    '7_days_before',
    '14_days_before',
  ];
  const validDelivery: ReminderDeliveryMethod[] = [
    'in_app_email_draft',
    'email_draft',
    'whatsapp_dm_draft',
  ];
  const validFreq: ReminderFrequency[] = ['once', 'every_3_days', 'weekly', 'biweekly'];
  const validMode: ReminderMode[] = ['draft_only', 'scheduled_alert', 'auto_email'];

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : DEFAULT_REMINDER_CONFIG.enabled,
    timingPreset:
      raw?.timingPreset && validTiming.includes(raw.timingPreset)
        ? raw.timingPreset
        : DEFAULT_REMINDER_CONFIG.timingPreset,
    deliveryMethod:
      raw?.deliveryMethod && validDelivery.includes(raw.deliveryMethod)
        ? raw.deliveryMethod
        : DEFAULT_REMINDER_CONFIG.deliveryMethod,
    frequency:
      raw?.frequency && validFreq.includes(raw.frequency)
        ? raw.frequency
        : DEFAULT_REMINDER_CONFIG.frequency,
    mode:
      raw?.mode && validMode.includes(raw.mode) ? raw.mode : DEFAULT_REMINDER_CONFIG.mode,
    lastPreparedAt: raw?.lastPreparedAt || null,
    lastEmailedAt: typeof raw?.lastEmailedAt === 'string' && raw.lastEmailedAt ? raw.lastEmailedAt : null,
    emailBrandContact: Boolean(raw?.emailBrandContact),
    brandContactName: normalizeBrandContactName(raw?.brandContactName),
    brandContactEmail: normalizeBrandContactEmail(raw?.brandContactEmail),
    brandConsentConfirmed: Boolean(raw?.brandConsentConfirmed),
    brandSendOverdue: Boolean(raw?.brandSendOverdue),
    brandReminderNote: normalizeBrandReminderNote(raw?.brandReminderNote),
    brandLastEmailedAt:
      typeof raw?.brandLastEmailedAt === 'string' && raw.brandLastEmailedAt
        ? raw.brandLastEmailedAt
        : null,
  };
}

export function parseDealNotesAndMeta(rawNotes?: string | null): {
  displayNotes: string;
  meta: DealLifecycleMeta;
} {
  if (!rawNotes || typeof rawNotes !== 'string') {
    return { displayNotes: '', meta: {} };
  }

  const match = rawNotes.match(META_REGEX);
  if (!match) {
    return { displayNotes: rawNotes.trim(), meta: {} };
  }

  const displayNotes = rawNotes.replace(META_REGEX, '').trim();
  try {
    const parsed = JSON.parse(match[1]);
    if (parsed && typeof parsed === 'object') {
      return {
        displayNotes,
        meta: {
          workflow_stage: parsed.workflow_stage,
          reminder_config: parsed.reminder_config
            ? normalizeReminderConfig(parsed.reminder_config)
            : undefined,
          history_log: Array.isArray(parsed.history_log) ? parsed.history_log : undefined,
          closed_at: parsed.closed_at || null,
          closure_outcome: parsed.closure_outcome || null,
          closure_note: parsed.closure_note || null,
          renewed_from_deal_id: parsed.renewed_from_deal_id || null,
        },
      };
    }
  } catch {
    // Ignore malformed metadata footer and preserve clean notes
  }

  return { displayNotes, meta: {} };
}

export function serializeDealNotesAndMeta(
  displayNotes: string,
  meta: DealLifecycleMeta
): string {
  const cleanNotes = (displayNotes || '').replace(META_REGEX, '').trim();
  const compactHistory = Array.isArray(meta.history_log)
    ? meta.history_log.slice(0, 20)
    : undefined;

  const payload: DealLifecycleMeta = {
    ...(meta.workflow_stage ? { workflow_stage: meta.workflow_stage } : {}),
    ...(meta.reminder_config ? { reminder_config: normalizeReminderConfig(meta.reminder_config) } : {}),
    ...(compactHistory && compactHistory.length > 0 ? { history_log: compactHistory } : {}),
    ...(meta.closed_at ? { closed_at: meta.closed_at } : {}),
    ...(meta.closure_outcome ? { closure_outcome: meta.closure_outcome } : {}),
    ...(meta.closure_note ? { closure_note: meta.closure_note.slice(0, 300) } : {}),
    ...(meta.renewed_from_deal_id ? { renewed_from_deal_id: meta.renewed_from_deal_id } : {}),
  };

  if (Object.keys(payload).length === 0) {
    return cleanNotes.slice(0, 4800);
  }

  let serializedMeta = JSON.stringify(payload);
  // Keep full notes string safely inside 5000-char server validation limit
  if (cleanNotes.length + serializedMeta.length + 32 > 4900 && payload.history_log) {
    payload.history_log = payload.history_log.slice(0, 8);
    serializedMeta = JSON.stringify(payload);
  }

  const maxNotesLen = Math.max(200, 4850 - serializedMeta.length);
  const safeNotes = cleanNotes.slice(0, maxNotesLen);
  return `${safeNotes}${META_OPEN}${serializedMeta}${META_CLOSE}`.trim();
}

export function stripDealMeta(rawNotes?: string | null): string {
  return parseDealNotesAndMeta(rawNotes).displayNotes;
}

export function mapWorkflowToDbStatus(
  stage: WorkflowStage | undefined,
  fallback: DealStatus = 'active'
): DealStatus {
  if (!stage) return fallback;
  if (stage === 'cancelled') return 'cancelled';
  if (stage === 'closed' || stage === 'renewed') return 'completed';
  return 'active';
}

export function hydrateDeal(raw: DbDeal, todayStr: string = new Date().toISOString().split('T')[0]): DbDeal {
  const { displayNotes, meta } = parseDealNotesAndMeta(raw.notes);
  const normalizedPaymentStatus =
    raw.payment_status === 'pending' && raw.payment_due_date && raw.payment_due_date < todayStr
      ? 'overdue'
      : raw.payment_status;

  const inferredStage: WorkflowStage =
    meta.workflow_stage ||
    (raw.deal_status === 'cancelled'
      ? 'cancelled'
      : raw.deal_status === 'completed'
      ? 'closed'
      : normalizedPaymentStatus === 'overdue'
      ? 'overdue'
      : normalizedPaymentStatus === 'paid'
      ? 'paid'
      : 'active');

  const baseHistory: DealHistoryEvent[] =
    meta.history_log && meta.history_log.length > 0
      ? meta.history_log
      : [createHistoryEvent('created', `Deal created for ${raw.brand_name}`, raw.created_at)];

  const mergedRawReminder =
    raw.reminder_config && typeof raw.reminder_config === 'object'
      ? {
          ...raw.reminder_config,
          ...(meta.reminder_config || {}),
          brandLastEmailedAt:
            meta.reminder_config?.brandLastEmailedAt ||
            raw.reminder_config.brandLastEmailedAt ||
            null,
          lastEmailedAt:
            meta.reminder_config?.lastEmailedAt ||
            raw.reminder_config.lastEmailedAt ||
            null,
        }
      : meta.reminder_config;

  return {
    ...raw,
    payment_status: normalizedPaymentStatus,
    notes: displayNotes,
    workflow_stage: inferredStage,
    reminder_config: normalizeReminderConfig(mergedRawReminder),
    history_log: baseHistory,
    closed_at: meta.closed_at || null,
    closure_outcome: meta.closure_outcome || null,
    closure_note: meta.closure_note || null,
    renewed_from_deal_id: meta.renewed_from_deal_id || null,
  };
}

export function computeEffectiveDealStage(
  deal: DbDeal,
  todayStr: string = new Date().toISOString().split('T')[0]
): {
  stage: WorkflowStage;
  label: string;
  tone: 'danger' | 'warning' | 'success' | 'info' | 'neutral';
} {
  if (deal.deal_status === 'cancelled' || deal.workflow_stage === 'cancelled') {
    return { stage: 'cancelled', label: 'Cancelled', tone: 'neutral' };
  }
  if (deal.workflow_stage === 'renewed') {
    return { stage: 'renewed', label: 'Renewed', tone: 'success' };
  }
  if (deal.deal_status === 'completed' || deal.workflow_stage === 'closed') {
    return { stage: 'closed', label: 'Closed', tone: 'neutral' };
  }

  const isOverdue =
    deal.payment_status === 'overdue' ||
    (deal.payment_status === 'pending' &&
      Boolean(deal.payment_due_date) &&
      (deal.payment_due_date as string) < todayStr);

  if (isOverdue) {
    return { stage: 'overdue', label: 'Overdue', tone: 'danger' };
  }

  const hasExpiringUsage = (() => {
    if (!deal.usage_end_date || deal.usage_type === 'none') return false;
    const diffDays = Math.ceil(
      (new Date(deal.usage_end_date).getTime() - new Date(todayStr).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    return diffDays >= 0 && diffDays <= 30;
  })();

  if (deal.workflow_stage === 'draft') {
    return { stage: 'draft', label: 'Draft', tone: 'neutral' };
  }

  if (hasExpiringUsage && deal.payment_status === 'paid') {
    return { stage: 'rights_expiring', label: 'Rights Expiring', tone: 'warning' };
  }

  if (deal.payment_status === 'paid' || deal.workflow_stage === 'paid') {
    return { stage: 'paid', label: 'Paid', tone: 'success' };
  }

  if (deal.workflow_stage === 'invoice_sent') {
    return { stage: 'invoice_sent', label: 'Invoice Sent', tone: 'info' };
  }

  if (deal.workflow_stage === 'delivered') {
    return { stage: 'delivered', label: 'Delivered', tone: 'info' };
  }

  if (hasExpiringUsage) {
    return { stage: 'rights_expiring', label: 'Rights Expiring', tone: 'warning' };
  }

  return { stage: 'active', label: 'Active', tone: 'info' };
}

export function computeSuggestedFollowUpDate(
  dueDate: string | null | undefined,
  timingPreset: ReminderTimingPreset
): string | null {
  if (!dueDate) return null;
  const parsed = new Date(dueDate);
  if (isNaN(parsed.getTime())) return null;

  const offsets: Record<ReminderTimingPreset, number> = {
    on_due_date: 0,
    '3_days_before': -3,
    '7_days_before': -7,
    '14_days_before': -14,
  };
  parsed.setUTCDate(parsed.getUTCDate() + (offsets[timingPreset] ?? 0));
  return parsed.toISOString().split('T')[0];
}

export function generateFollowUpDraft(
  deal: DbDeal,
  templateType: 'payment_nudge' | 'overdue_escalation' | 'usage_renewal' | 'deliverable_checkin',
  channel: 'email' | 'dm' = 'email'
): { subject: string; body: string } {
  const brand = deal.brand_name || 'Partner Team';
  const symbol = deal.currency === 'USD' ? '$' : deal.currency === 'EUR' ? '€' : deal.currency === 'GBP' ? '£' : '₹';
  const amountLabel = `${symbol}${Number(deal.deal_amount || 0).toLocaleString('en-IN')}`;
  const dueText = deal.payment_due_date
    ? new Date(deal.payment_due_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'the agreed date';
  const usageEndText = deal.usage_end_date
    ? new Date(deal.usage_end_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'soon';

  if (templateType === 'usage_renewal') {
    const subject = `Licensing Window Notice — ${brand} Campaign`;
    const body =
      channel === 'dm'
        ? `Hi ${brand} team! Quick heads-up that the agreed usage rights for ${deal.deliverables || 'our recent campaign'} wrap up on ${usageEndText}. Would you like me to share renewal options if the brand plans to keep running those creatives?`
        : `Hi ${brand} team,\n\nI hope the campaign is performing well!\n\nAs a quick note from my deal tracker, the agreed ${deal.usage_type === 'paid_ads' ? 'paid usage' : 'usage rights'} window for ${deal.deliverables || 'our recent deliverables'} ends on ${usageEndText}.\n\nIf you plan to keep the assets live or boost them beyond ${usageEndText}, please let me know and I will be glad to send over a 30/60/90-day licensing extension quote.\n\nBest regards,`;
    return { subject, body };
  }

  if (templateType === 'overdue_escalation') {
    const subject = `Past-Due Invoice Follow-Up — ${brand} (${amountLabel})`;
    const body =
      channel === 'dm'
        ? `Hi ${brand} team — following up on the ${amountLabel} invoice for ${deal.deliverables || 'our completed campaign'}, which was due on ${dueText}. Could your finance team share an updated payout date? Happy to resend the invoice copy if needed!`
        : `Hi ${brand} team,\n\nI am writing to follow up on the outstanding invoice of ${amountLabel} for ${deal.deliverables || 'our collaboration'}, which was scheduled for payment on ${dueText}.\n\nCould you confirm the current payment status or share an expected settlement date from your finance team? Please let me know if any updated invoice copy or tax details are needed on my end.\n\nThank you for your help,\nBest regards,`;
    return { subject, body };
  }

  if (templateType === 'deliverable_checkin') {
    const subject = `Campaign Status & Invoice Check-in — ${brand}`;
    const body =
      channel === 'dm'
        ? `Hi ${brand} team! Checking in on ${deal.deliverables || 'our deliverables'} and confirming our payment timeline (${amountLabel}, target ${dueText}). Let me know if you need anything else from my side.`
        : `Hi ${brand} team,\n\nHope you are having a great week. I wanted to check in on ${deal.deliverables || 'the campaign deliverables'} and confirm everything looks good for processing the ${amountLabel} invoice due on ${dueText}.\n\nBest regards,`;
    return { subject, body };
  }

  const subject = `Gentle Payment Reminder — ${brand} (${amountLabel})`;
  const body =
    channel === 'dm'
      ? `Hi ${brand} team! Sending a quick reminder that the ${amountLabel} invoice for ${deal.deliverables || 'our collaboration'} is coming up on ${dueText}. Let me know if you need any details for processing!`
      : `Hi ${brand} team,\n\nI hope everything is going well. Sending a quick, polite reminder regarding the ${amountLabel} invoice for ${deal.deliverables || 'our campaign'}, due on ${dueText}.\n\nPlease let me know if your accounts team needs any extra documentation or confirmation from my side.\n\nBest regards,`;
  return { subject, body };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  // Neutralize spreadsheet formula triggers on export
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportDealsAsCsv(deals: DbDeal[]): string {
  const headers = [
    'ID',
    'Brand Name',
    'Stage',
    'Deal Amount',
    'Currency',
    'Deliverables',
    'Payment Status',
    'Payment Due Date',
    'Usage Type',
    'Usage Start Date',
    'Usage End Date',
    'Follow-Up Date',
    'Reminder Mode',
    'Reminder Channel',
    'Closure Outcome',
    'Notes',
    'Created At',
    'Updated At',
  ];

  const rows = deals.map((d) => {
    const { stage } = computeEffectiveDealStage(d);
    const notes = stripDealMeta(d.notes);
    return [
      d.id,
      d.brand_name,
      stage,
      d.deal_amount,
      d.currency,
      d.deliverables || '',
      d.payment_status,
      d.payment_due_date || '',
      d.usage_type,
      d.usage_start_date || '',
      d.usage_end_date || '',
      d.follow_up_date || '',
      d.reminder_config?.mode || 'draft_only',
      d.reminder_config?.deliveryMethod || 'in_app_email_draft',
      d.closure_outcome || '',
      notes,
      d.created_at,
      d.updated_at,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function exportDealsAsJson(deals: DbDeal[]): string {
  const cleaned = deals.map((d) => ({
    ...d,
    notes: stripDealMeta(d.notes),
    effective_stage: computeEffectiveDealStage(d).stage,
  }));
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      totalDeals: cleaned.length,
      deals: cleaned,
    },
    null,
    2
  );
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
