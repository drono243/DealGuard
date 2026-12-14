import React, { useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Shield,
  Clock,
  Edit2,
  Trash2,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Archive,
  Bell,
  History,
  X,
  ChevronDown,
  Calendar,
  Mail,
  Eye,
  Send,
  AlertCircle,
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useRouter } from '../../contexts/RouterContext';
import { AddDealModal } from '../../components/AddDealModal';
import { supabase, isSupabaseReady } from '../../lib/supabase';
import { buildBrandEmailContent } from '../../lib/brandEmailPreview';
import {
  computeEffectiveDealStage,
  generateFollowUpDraft,
  mapWorkflowToDbStatus,
  REMINDER_DELIVERY_LABELS,
  REMINDER_FREQUENCY_LABELS,
  REMINDER_MODE_LABELS,
  REMINDER_TIMING_LABELS,
  WORKFLOW_STAGE_LABELS,
} from '../../lib/dealLifecycle';
import {
  DealClosureOutcome,
  ReminderDeliveryMethod,
  ReminderFrequency,
  ReminderMode,
  ReminderTimingPreset,
  UsageType,
  WorkflowStage,
} from '../../types';

interface DealDetailViewProps {
  dealId: string;
}

const STAGE_STEPS: WorkflowStage[] = [
  'draft',
  'active',
  'delivered',
  'invoice_sent',
  'overdue',
  'paid',
  'rights_expiring',
  'renewed',
  'closed',
  'cancelled',
];

export const DealDetailView: React.FC<DealDetailViewProps> = ({ dealId }) => {
  const { deals, deleteDeal, updateDeal, logReminderPrepared, closeDeal, renewDeal } = useDeals();
  const { user, session } = useAuth();
  const { isPremium } = useSubscription();
  const { navigate } = useRouter();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Follow-up draft composer state
  const [templateType, setTemplateType] = useState<
    'payment_nudge' | 'overdue_escalation' | 'usage_renewal' | 'deliverable_checkin'
  >('payment_nudge');
  const [draftChannel, setDraftChannel] = useState<'email' | 'dm'>('email');
  const [copiedDraft, setCopiedDraft] = useState(false);

  // Brand email preview & test email state
  const [showBrandPreviewModal, setShowBrandPreviewModal] = useState(false);
  const [sendingTestVariant, setSendingTestVariant] = useState<'creator' | 'brand_preview' | null>(null);
  const [testEmailStatus, setTestEmailStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Close & Renewal modals
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closureOutcome, setClosureOutcome] = useState<DealClosureOutcome>('paid_closed');
  const [closureNote, setClosureNote] = useState('');
  const [closingDeal, setClosingDeal] = useState(false);

  const [showRenewModal, setShowRenewModal] = useState(false);
  const [renewAmount, setRenewAmount] = useState('');
  const [renewDeliverables, setRenewDeliverables] = useState('');
  const [renewUsageType, setRenewUsageType] = useState<UsageType>('paid_ads');
  const [renewStartDate, setRenewStartDate] = useState('');
  const [renewEndDate, setRenewEndDate] = useState('');
  const [renewDueDate, setRenewDueDate] = useState('');
  const [renewing, setRenewing] = useState(false);

  const deal = deals.find((d) => d.id === dealId);

  if (!deal) {
    return (
      <div className="dg-card p-8 text-center space-y-4">
        <p className="text-[var(--text-secondary)] text-[14px]">Deal not found or has been removed.</p>
        <button
          onClick={() => navigate('/app/deals')}
          className="dg-btn dg-btn-secondary"
        >
          Back to all deals
        </button>
      </div>
    );
  }

  const effective = computeEffectiveDealStage(deal);
  const draft = generateFollowUpDraft(deal, templateType, draftChannel);

  const formatCurrency = (val: number, cur: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: cur || 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleStageChange = async (nextStage: WorkflowStage) => {
    await updateDeal(deal.id, {
      workflow_stage: nextStage,
      deal_status: mapWorkflowToDbStatus(nextStage, deal.deal_status),
      ...(nextStage === 'paid' ? { payment_status: 'paid' } : {}),
      ...(nextStage === 'overdue' ? { payment_status: 'overdue' } : {}),
    });
  };

  const handleReminderPrefUpdate = async (patch: Partial<NonNullable<typeof deal.reminder_config>>) => {
    if (patch.mode === 'auto_email' && !isPremium) {
      setTestEmailStatus({
        type: 'error',
        text: 'An active DealGuard Pro trial or subscription is required for automatic email reminders.',
      });
      return;
    }
    setTestEmailStatus(null);
    await updateDeal(deal.id, {
      reminder_config: {
        ...(deal.reminder_config || {}),
        ...patch,
      },
    });
  };

  const handleSendTestReminder = async (variant: 'creator' | 'brand_preview') => {
    if (!isPremium) {
      setTestEmailStatus({
        type: 'error',
        text: 'An active DealGuard Pro trial or subscription is required to send test reminder emails.',
      });
      return;
    }

    setSendingTestVariant(variant);
    setTestEmailStatus(null);

    try {
      let token = session?.access_token || null;
      if (isSupabaseReady()) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.access_token) token = data.session.access_token;
        } catch {}
      }

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/deals/test-reminder', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          dealId: deal.id,
          variant,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not send test email.');
      }

      setTestEmailStatus({
        type: 'success',
        text:
          variant === 'brand_preview'
            ? `Brand email preview sent to your email (${data?.deliveredTo || user?.email || 'your account'}). Nothing was sent to the brand.`
            : `Test reminder sent to your email (${data?.deliveredTo || user?.email || 'your account'}).`,
      });
    } catch (err: unknown) {
      setTestEmailStatus({
        type: 'error',
        text: (err as Error).message || 'Failed to send test email.',
      });
    } finally {
      setSendingTestVariant(null);
    }
  };

  const creatorDisplayName =
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    user?.email?.split('@')[0] ||
    'Creator';
  const creatorAccountEmail = user?.email || 'you@example.com';

  const brandEmailPreview = buildBrandEmailContent({
    deal,
    creatorName: creatorDisplayName,
    creatorEmail: creatorAccountEmail,
    fromAddress: 'reminders@dealguard.app',
    unsubscribeUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/api/deals/unsubscribe?token=preview`,
    reminderType: deal.payment_status === 'overdue' ? 'payment_overdue' : 'payment_due_soon',
  });

  const handleCopyAndLogDraft = async () => {
    const text = draftChannel === 'email' ? `Subject: ${draft.subject}\n\n${draft.body}` : draft.body;
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedDraft(true);
    await logReminderPrepared(deal.id, draftChannel === 'dm' ? 'DM Draft' : 'Email Draft');
    setTimeout(() => setCopiedDraft(false), 2000);
  };

  const handleCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClosingDeal(true);
    await closeDeal(deal.id, closureOutcome, closureNote.trim() || undefined);
    setClosingDeal(false);
    setShowCloseModal(false);
    setClosureNote('');
  };

  const openRenewModal = () => {
    setRenewAmount(String(deal.deal_amount || ''));
    setRenewDeliverables(`Licensing extension — ${deal.deliverables || deal.brand_name}`);
    setRenewUsageType(deal.usage_type === 'none' ? 'paid_ads' : deal.usage_type);
    setRenewStartDate(deal.usage_end_date || '');
    setRenewEndDate('');
    setRenewDueDate('');
    setShowRenewModal(true);
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRenewing(true);
    const res = await renewDeal(deal, {
      deal_amount: parseFloat(renewAmount) || Number(deal.deal_amount) || 0,
      deliverables: renewDeliverables.trim(),
      usage_type: renewUsageType,
      usage_start_date: renewStartDate || null,
      usage_end_date: renewEndDate || null,
      payment_due_date: renewDueDate || null,
    });
    setRenewing(false);
    setShowRenewModal(false);
    if (res.data?.id) {
      navigate(`/app/deals/${res.data.id}`);
    }
  };

  const handleDelete = async () => {
    if (window.confirm(`Are you sure you want to permanently delete the deal with ${deal.brand_name}?`)) {
      setIsDeleting(true);
      await deleteDeal(deal.id);
      navigate('/app/deals');
    }
  };

  const getStageBadgeClass = (tone: 'danger' | 'warning' | 'success' | 'info' | 'neutral') => {
    switch (tone) {
      case 'danger':
        return 'dg-badge dg-badge-danger';
      case 'warning':
        return 'dg-badge dg-badge-warning';
      case 'success':
        return 'dg-badge dg-badge-success';
      case 'info':
        return 'dg-badge dg-badge-accent';
      default:
        return 'dg-badge dg-badge-neutral';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-12">
      {/* Back link */}
      <button
        onClick={() => navigate('/app/deals')}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to deals</span>
      </button>

      {/* Main Header Card */}
      <div className="dg-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[24px] font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                {deal.brand_name}
              </h1>
              <span className={getStageBadgeClass(effective.tone)}>
                {effective.label}
              </span>
              {deal.renewed_from_deal_id && (
                <button
                  type="button"
                  onClick={() => navigate(`/app/deals/${deal.renewed_from_deal_id}`)}
                  className="dg-badge dg-badge-neutral hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Renewed from prior deal →
                </button>
              )}
            </div>
            <p className="text-[20px] font-semibold text-[var(--text-primary)] mt-2 tabular-nums">
              {formatCurrency(deal.deal_amount, deal.currency)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openRenewModal}
              className="dg-btn dg-btn-sm dg-btn-secondary text-[var(--success-text)] border-[var(--success-border)] bg-[var(--success-bg)]/60 hover:bg-[var(--success-bg)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Renew Deal</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="dg-btn dg-btn-sm dg-btn-secondary"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Close Deal</span>
            </button>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="dg-btn dg-btn-sm dg-btn-secondary"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="dg-btn dg-btn-sm dg-btn-secondary text-[var(--danger-text)] border-[var(--danger-border)] bg-[var(--danger-bg)]/50 hover:bg-[var(--danger-bg)]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Workflow Stage Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
          <div>
            <span className="text-[13px] font-semibold text-[var(--text-primary)] block">
              Workflow stage
            </span>
            <span className="text-[13px] text-[var(--text-secondary)]">
              Update where this collaboration sits from draft to paid closure or renewal.
            </span>
          </div>
          <div className="relative sm:w-52 shrink-0">
            <select
              value={deal.workflow_stage || effective.stage}
              onChange={(e) => handleStageChange(e.target.value as WorkflowStage)}
              className="dg-select"
            >
              {STAGE_STEPS.map((st) => (
                <option key={st} value={st}>
                  {WORKFLOW_STAGE_LABELS[st]}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Closure Banner */}
        {deal.closed_at && deal.closure_outcome && (
          <div className="p-4 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[13px] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                Deal closed ({deal.closure_outcome.replace(/_/g, ' ')}) on{' '}
                {new Date(deal.closed_at).toLocaleDateString()}
              </span>
              {deal.closure_note && (
                <p className="text-[var(--text-secondary)]">{deal.closure_note}</p>
              )}
            </div>
          </div>
        )}

        {/* Deliverables */}
        <div className="space-y-1">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            Deliverables
          </span>
          <p className="text-[15px] text-[var(--text-primary)] font-medium">
            {deal.deliverables || 'No specific deliverables entered'}
          </p>
        </div>

        {/* 3 Core Pillars in Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5 border-t border-[var(--border)]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)]/70 border border-[var(--border)] space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
              <CreditCard className="w-4 h-4 text-[var(--accent)]" />
              <span>Payment visibility</span>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">Status</div>
              <div
                className={`text-[14px] font-semibold capitalize mt-0.5 ${
                  deal.payment_status === 'paid'
                    ? 'text-[var(--success-text)]'
                    : deal.payment_status === 'overdue'
                    ? 'text-[var(--danger-text)]'
                    : 'text-[var(--warning-text)]'
                }`}
              >
                {deal.payment_status}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">Due date</div>
              <div className="text-[13px] font-medium text-[var(--text-primary)] tabular-nums mt-0.5">
                {deal.payment_due_date || 'Not specified'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)]/70 border border-[var(--border)] space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
              <Shield className="w-4 h-4 text-[var(--accent)]" />
              <span>Usage rights</span>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">License type</div>
              <div className="text-[14px] font-medium text-[var(--text-primary)] capitalize mt-0.5">
                {deal.usage_type.replace(/_/g, ' ')}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">Period</div>
              <div className="text-[13px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                {deal.usage_start_date ? `${deal.usage_start_date} → ${deal.usage_end_date || 'Ongoing'}` : 'No period set'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)]/70 border border-[var(--border)] space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
              <Clock className="w-4 h-4 text-[var(--accent)]" />
              <span>Follow-up</span>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">Scheduled date</div>
              <div className="text-[14px] font-medium text-[var(--text-primary)] tabular-nums mt-0.5">
                {deal.follow_up_date || 'None scheduled'}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">Last prepared</div>
              <div className="text-[13px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                {deal.reminder_config?.lastPreparedAt
                  ? new Date(deal.reminder_config.lastPreparedAt).toLocaleDateString()
                  : 'Not prepared yet'}
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {deal.notes && (
          <div className="pt-5 border-t border-[var(--border)] space-y-1.5">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              Internal notes
            </span>
            <p className="text-[14px] text-[var(--text-primary)] bg-[var(--bg-surface-raised)] p-4 rounded-xl border border-[var(--border)] whitespace-pre-wrap leading-relaxed">
              {deal.notes}
            </p>
          </div>
        )}

        {/* Metadata Footer */}
        <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between text-[12px] text-[var(--text-muted)] tabular-nums">
          <span>Created: {new Date(deal.created_at).toLocaleDateString()}</span>
          <span>ID: {deal.id.substring(0, 12)}</span>
        </div>
      </div>

      {/* Reminder Preferences & Draft Composer */}
      <div className="dg-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--accent)]" />
              <span>Reminder preferences & follow-up drafts</span>
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Customize reminder timing and prepare polite follow-up messages. DealGuard prepares drafts—you stay in control of sending.
            </p>
          </div>
        </div>

        {/* Inline reminder settings */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="dg-label mb-1.5">Timing</label>
            <div className="relative">
              <select
                value={deal.reminder_config?.timingPreset || '3_days_before'}
                onChange={(e) =>
                  handleReminderPrefUpdate({ timingPreset: e.target.value as ReminderTimingPreset })
                }
                className="dg-select text-[13px]"
              >
                {(Object.keys(REMINDER_TIMING_LABELS) as ReminderTimingPreset[]).map((k) => (
                  <option key={k} value={k}>
                    {REMINDER_TIMING_LABELS[k]}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="dg-label mb-1.5">Delivery channel</label>
            <div className="relative">
              <select
                value={deal.reminder_config?.deliveryMethod || 'in_app_email_draft'}
                onChange={(e) =>
                  handleReminderPrefUpdate({ deliveryMethod: e.target.value as ReminderDeliveryMethod })
                }
                className="dg-select text-[13px]"
              >
                {(Object.keys(REMINDER_DELIVERY_LABELS) as ReminderDeliveryMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {REMINDER_DELIVERY_LABELS[k]}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="dg-label mb-1.5">Frequency</label>
            <div className="relative">
              <select
                value={deal.reminder_config?.frequency || 'every_3_days'}
                onChange={(e) =>
                  handleReminderPrefUpdate({ frequency: e.target.value as ReminderFrequency })
                }
                className="dg-select text-[13px]"
              >
                {(Object.keys(REMINDER_FREQUENCY_LABELS) as ReminderFrequency[]).map((k) => (
                  <option key={k} value={k}>
                    {REMINDER_FREQUENCY_LABELS[k]}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="dg-label mb-1.5">Mode</label>
            <div className="relative">
              <select
                value={deal.reminder_config?.mode || 'draft_only'}
                onChange={(e) =>
                  handleReminderPrefUpdate({ mode: e.target.value as ReminderMode })
                }
                className="dg-select text-[13px]"
              >
                {(Object.keys(REMINDER_MODE_LABELS) as ReminderMode[]).map((k) => (
                  <option key={k} value={k}>
                    {REMINDER_MODE_LABELS[k]}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Brand Contact Reminder Summary & Test Actions */}
        <div className="rounded-xl bg-[var(--bg-surface-raised)]/70 border border-[var(--border)] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Brand contact reminders</span>
                </span>
                <span
                  className={`dg-badge ${
                    deal.reminder_config?.mode === 'auto_email' &&
                    deal.reminder_config?.emailBrandContact &&
                    deal.reminder_config?.brandConsentConfirmed
                      ? 'dg-badge-accent'
                      : 'dg-badge-neutral'
                  }`}
                >
                  {deal.reminder_config?.mode === 'auto_email' &&
                  deal.reminder_config?.emailBrandContact &&
                  deal.reminder_config?.brandConsentConfirmed
                    ? 'Enabled'
                    : 'Off'}
                </span>
              </div>

              {deal.reminder_config?.brandContactEmail ? (
                <p className="text-[13px] text-[var(--text-secondary)]">
                  {deal.reminder_config.brandContactName
                    ? `${deal.reminder_config.brandContactName} (${deal.reminder_config.brandContactEmail})`
                    : deal.reminder_config.brandContactEmail}
                </p>
              ) : (
                <p className="text-[12px] text-[var(--text-muted)]">
                  No brand contact configured. Click Edit to add a brand manager or accounts email.
                </p>
              )}

              <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                Brand last emailed:{' '}
                <span className="font-medium text-[var(--text-secondary)]">
                  {deal.reminder_config?.brandLastEmailedAt
                    ? new Date(deal.reminder_config.brandLastEmailedAt).toLocaleDateString()
                    : 'Never'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                id="preview-brand-email-btn"
                type="button"
                onClick={() => setShowBrandPreviewModal(true)}
                className="dg-btn dg-btn-sm dg-btn-secondary"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview brand email</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="dg-btn dg-btn-sm dg-btn-secondary"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit contact</span>
              </button>
            </div>
          </div>

          {deal.reminder_config?.mode === 'auto_email' && (
            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="send-creator-test-email-btn"
                  type="button"
                  disabled={sendingTestVariant !== null}
                  onClick={() => handleSendTestReminder('creator')}
                  className="dg-btn dg-btn-sm dg-btn-secondary"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {sendingTestVariant === 'creator' ? 'Sending...' : 'Send me a test email'}
                  </span>
                </button>
                <button
                  id="send-brand-preview-email-btn"
                  type="button"
                  disabled={sendingTestVariant !== null}
                  onClick={() => handleSendTestReminder('brand_preview')}
                  className="dg-btn dg-btn-sm dg-btn-secondary"
                >
                  <Send className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>
                    {sendingTestVariant === 'brand_preview'
                      ? 'Sending preview...'
                      : 'Send brand email preview to me'}
                  </span>
                </button>
              </div>
              <span className="text-[12px] text-[var(--text-muted)]">
                Test emails always go only to your account email.
              </span>
            </div>
          )}

          {testEmailStatus && (
            <div
              className={`p-3 rounded-lg text-[12px] flex items-start gap-2 border ${
                testEmailStatus.type === 'success'
                  ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
                  : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
              }`}
            >
              {testEmailStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{testEmailStatus.text}</span>
            </div>
          )}
        </div>

        {/* Draft Composer */}
        <div className="rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  value={templateType}
                  onChange={(e) => setTemplateType(e.target.value as typeof templateType)}
                  className="dg-select h-9 text-[13px]"
                >
                  <option value="payment_nudge">Polite Payment Nudge</option>
                  <option value="overdue_escalation">Overdue Invoice Follow-Up</option>
                  <option value="usage_renewal">Usage License Renewal Pitch</option>
                  <option value="deliverable_checkin">Deliverable & Invoice Check-in</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="inline-flex rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setDraftChannel('email')}
                  className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                    draftChannel === 'email'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => setDraftChannel('dm')}
                  className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                    draftChannel === 'dm'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  WhatsApp / DM
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyAndLogDraft}
              className="dg-btn dg-btn-sm dg-btn-primary"
            >
              {copiedDraft ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied & Logged!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy & Mark Draft Prepared</span>
                </>
              )}
            </button>
          </div>

          <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] p-4 space-y-2.5">
            {draftChannel === 'email' && (
              <div className="text-[13px] font-medium text-[var(--text-primary)] border-b border-[var(--border)] pb-2.5">
                <span className="text-[var(--text-muted)] mr-1.5">Subject:</span>
                {draft.subject}
              </div>
            )}
            <pre className="text-[13px] text-[var(--text-secondary)] whitespace-pre-wrap font-sans leading-relaxed">
              {draft.body}
            </pre>
          </div>
        </div>
      </div>

      {/* Deal Activity & History Timeline */}
      <div className="dg-card p-6 space-y-4">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--text-muted)]" />
          <span>Deal history & activity log</span>
        </h2>

        {deal.history_log && deal.history_log.length > 0 ? (
          <div className="space-y-2.5">
            {deal.history_log.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-surface-raised)]/70 border border-[var(--border)] text-[13px]"
              >
                <div className="space-y-0.5">
                  <span className="text-[var(--text-primary)] font-medium block">{evt.summary}</span>
                  <span className="text-[12px] text-[var(--text-muted)] capitalize">
                    {evt.type.replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {new Date(evt.at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[var(--text-muted)]">No activity recorded yet.</p>
        )}
      </div>

      {/* Close Deal Modal */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="dg-modal-panel w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">Close or archive deal</h3>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCloseSubmit} className="space-y-4">
              <div>
                <label className="dg-label mb-1.5">Closure outcome</label>
                <div className="relative">
                  <select
                    value={closureOutcome}
                    onChange={(e) => setClosureOutcome(e.target.value as DealClosureOutcome)}
                    className="dg-select"
                  >
                    <option value="paid_closed">Paid & Completed Cleanly</option>
                    <option value="renewed">Completed & Renewed</option>
                    <option value="cancelled_no_pay">Cancelled / Campaign Dropped</option>
                    <option value="archived">Archived for Records</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="dg-label mb-1.5">Closure note (optional)</label>
                <textarea
                  rows={2}
                  value={closureNote}
                  onChange={(e) => setClosureNote(e.target.value)}
                  placeholder="e.g. Final UTR received, rights ended cleanly."
                  className="dg-textarea"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="dg-btn dg-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={closingDeal}
                  className="dg-btn dg-btn-primary"
                >
                  {closingDeal ? 'Closing...' : 'Confirm Closure'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew Deal Modal */}
      {showRenewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="dg-modal-panel w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">Create linked renewal deal</h3>
              <button
                type="button"
                onClick={() => setShowRenewModal(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Creates a linked follow-on deal for {deal.brand_name} and marks this record as Renewed.
            </p>
            <form onSubmit={handleRenewSubmit} className="space-y-3.5">
              <div>
                <label className="dg-label mb-1.5">Renewal fee ({deal.currency})</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={renewAmount}
                  onChange={(e) => setRenewAmount(e.target.value)}
                  className="dg-input tabular-nums"
                />
              </div>
              <div>
                <label className="dg-label mb-1.5">Extension scope / deliverables</label>
                <input
                  type="text"
                  value={renewDeliverables}
                  onChange={(e) => setRenewDeliverables(e.target.value)}
                  className="dg-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="dg-label mb-1.5">Usage type</label>
                  <div className="relative">
                    <select
                      value={renewUsageType}
                      onChange={(e) => setRenewUsageType(e.target.value as UsageType)}
                      className="dg-select"
                    >
                      <option value="organic">Organic usage</option>
                      <option value="paid_ads">Paid ads only</option>
                      <option value="paid_and_organic">Paid + Organic</option>
                      <option value="none">None</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="dg-label mb-1.5">Payment due date</label>
                  <div className="relative">
                    <input
                      type="date"
                      value={renewDueDate}
                      onChange={(e) => setRenewDueDate(e.target.value)}
                      className="dg-date-input"
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="dg-label mb-1.5">License start</label>
                  <div className="relative">
                    <input
                      type="date"
                      value={renewStartDate}
                      onChange={(e) => setRenewStartDate(e.target.value)}
                      className="dg-date-input"
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="dg-label mb-1.5">License end</label>
                  <div className="relative">
                    <input
                      type="date"
                      value={renewEndDate}
                      onChange={(e) => setRenewEndDate(e.target.value)}
                      className="dg-date-input"
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRenewModal(false)}
                  className="dg-btn dg-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renewing}
                  className="dg-btn dg-btn-primary"
                >
                  {renewing ? 'Creating...' : 'Create Renewal Deal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Read-only Brand Email Preview Dialog */}
      {showBrandPreviewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="brand-preview-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBrandPreviewModal(false);
          }}
        >
          <div className="dg-modal-panel w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
              <div>
                <h3
                  id="brand-preview-modal-title"
                  className="text-[18px] font-semibold text-[var(--text-primary)]"
                >
                  Brand reminder email preview
                </h3>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  Read-only preview of the exact email sent to the brand contact before due date.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBrandPreviewModal(false)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] p-4 space-y-2 text-[13px]">
                <div className="flex gap-2">
                  <span className="text-[var(--text-muted)] w-16 shrink-0">From:</span>
                  <span className="text-[var(--text-primary)] font-medium break-all">
                    {brandEmailPreview.fromDisplay}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="text-[var(--text-muted)] w-16 shrink-0">To:</span>
                  <span className="text-[var(--text-primary)] break-all">
                    {brandEmailPreview.toDisplay || 'No brand contact email saved yet'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="text-[var(--text-muted)] w-16 shrink-0">Reply-To:</span>
                  <span className="text-[var(--text-secondary)] break-all">
                    {brandEmailPreview.replyTo}
                  </span>
                </div>
                <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
                  <span className="text-[var(--text-muted)] w-16 shrink-0">Subject:</span>
                  <span className="text-[var(--text-primary)] font-semibold">
                    {brandEmailPreview.subject}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] p-4">
                <pre className="text-[13px] text-[var(--text-secondary)] whitespace-pre-wrap font-sans leading-relaxed">
                  {brandEmailPreview.text}
                </pre>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowBrandPreviewModal(false)}
                className="dg-btn dg-btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <AddDealModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        dealToEdit={deal}
      />
    </div>
  );
};
