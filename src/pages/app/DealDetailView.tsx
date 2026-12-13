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
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { AddDealModal } from '../../components/AddDealModal';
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
  const { navigate } = useRouter();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Follow-up draft composer state
  const [templateType, setTemplateType] = useState<
    'payment_nudge' | 'overdue_escalation' | 'usage_renewal' | 'deliverable_checkin'
  >('payment_nudge');
  const [draftChannel, setDraftChannel] = useState<'email' | 'dm'>('email');
  const [copiedDraft, setCopiedDraft] = useState(false);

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
      <div className="p-8 text-center rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-4">
        <p className="text-zinc-400 text-sm">Deal not found or has been removed.</p>
        <button
          onClick={() => navigate('/app/deals')}
          className="px-4 py-2 rounded-lg bg-zinc-800 text-white text-xs font-medium"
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
    await updateDeal(deal.id, {
      reminder_config: {
        ...(deal.reminder_config || {}),
        ...patch,
      },
    });
  };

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
        return 'bg-rose-500/10 text-rose-300 border border-rose-500/20';
      case 'warning':
        return 'bg-amber-500/10 text-amber-300 border border-amber-500/20';
      case 'success':
        return 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20';
      case 'info':
        return 'bg-blue-500/10 text-blue-300 border border-blue-500/20';
      default:
        return 'bg-zinc-800 text-zinc-300 border border-white/[0.06]';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-200 pb-12">
      {/* Back link */}
      <button
        onClick={() => navigate('/app/deals')}
        className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to deals</span>
      </button>

      {/* Main Header Card */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-white tracking-tight">
                {deal.brand_name}
              </h1>
              <span className={`text-xs font-mono px-2.5 py-0.5 rounded ${getStageBadgeClass(effective.tone)}`}>
                {effective.label}
              </span>
              {deal.renewed_from_deal_id && (
                <button
                  type="button"
                  onClick={() => navigate(`/app/deals/${deal.renewed_from_deal_id}`)}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/[0.08] hover:text-white cursor-pointer"
                >
                  Renewed from prior deal →
                </button>
              )}
            </div>
            <p className="text-xl font-mono font-semibold text-zinc-200 mt-2">
              {formatCurrency(deal.deal_amount, deal.currency)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openRenewModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 text-xs font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Renew Deal</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Close Deal</span>
            </button>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-xs font-medium transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Workflow Stage Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900/50 border border-white/[0.06]">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
              Workflow Stage
            </span>
            <span className="text-xs text-zinc-300">
              Update where this collaboration sits from draft to paid closure or renewal.
            </span>
          </div>
          <select
            value={deal.workflow_stage || effective.stage}
            onChange={(e) => handleStageChange(e.target.value as WorkflowStage)}
            className="px-3 py-2 rounded-lg bg-zinc-950 border border-white/[0.1] text-white text-xs font-medium focus:outline-none focus:border-zinc-400"
          >
            {STAGE_STEPS.map((st) => (
              <option key={st} value={st}>
                {WORKFLOW_STAGE_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        {/* Closure Banner */}
        {deal.closed_at && deal.closure_outcome && (
          <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-white/[0.08] text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold text-white">
                Deal Closed ({deal.closure_outcome.replace(/_/g, ' ')}) on{' '}
                {new Date(deal.closed_at).toLocaleDateString()}
              </span>
              {deal.closure_note && (
                <p className="text-zinc-400">{deal.closure_note}</p>
              )}
            </div>
          </div>
        )}

        {/* Deliverables */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Deliverables
          </span>
          <p className="text-sm text-zinc-200 font-medium">
            {deal.deliverables || 'No specific deliverables entered'}
          </p>
        </div>

        {/* 3 Core Pillars in Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/[0.06]">
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <CreditCard className="w-4 h-4 text-zinc-300" />
              <span>PAYMENT VISIBILITY</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Status</div>
              <div
                className={`text-sm font-semibold capitalize font-mono ${
                  deal.payment_status === 'paid'
                    ? 'text-emerald-400'
                    : deal.payment_status === 'overdue'
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              >
                {deal.payment_status}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Due Date</div>
              <div className="text-xs font-mono text-zinc-200">
                {deal.payment_due_date || 'Not specified'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <Shield className="w-4 h-4 text-zinc-300" />
              <span>USAGE RIGHTS</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">License Type</div>
              <div className="text-sm font-medium text-zinc-200 capitalize">
                {deal.usage_type.replace(/_/g, ' ')}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Period</div>
              <div className="text-xs font-mono text-zinc-300">
                {deal.usage_start_date ? `${deal.usage_start_date} → ${deal.usage_end_date || 'Ongoing'}` : 'No period set'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <Clock className="w-4 h-4 text-zinc-300" />
              <span>FOLLOW-UP</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Scheduled Date</div>
              <div className="text-sm font-mono font-medium text-zinc-200">
                {deal.follow_up_date || 'None scheduled'}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Last Prepared</div>
              <div className="text-xs text-zinc-300">
                {deal.reminder_config?.lastPreparedAt
                  ? new Date(deal.reminder_config.lastPreparedAt).toLocaleDateString()
                  : 'Not prepared yet'}
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {deal.notes && (
          <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Internal Notes
            </span>
            <p className="text-xs sm:text-sm text-zinc-300 bg-zinc-900/40 p-3.5 rounded-lg border border-white/[0.05] whitespace-pre-wrap">
              {deal.notes}
            </p>
          </div>
        )}

        {/* Metadata Footer */}
        <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>Created: {new Date(deal.created_at).toLocaleDateString()}</span>
          <span>ID: {deal.id.substring(0, 12)}...</span>
        </div>
      </div>

      {/* Reminder Preferences & Draft Composer */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <span>Reminder Preferences & Follow-Up Drafts</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Customize reminder timing and prepare polite follow-up messages. DealGuard prepares drafts—you stay in control of sending.
            </p>
          </div>
        </div>

        {/* Inline reminder settings */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Timing</label>
            <select
              value={deal.reminder_config?.timingPreset || '3_days_before'}
              onChange={(e) =>
                handleReminderPrefUpdate({ timingPreset: e.target.value as ReminderTimingPreset })
              }
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:outline-none"
            >
              {(Object.keys(REMINDER_TIMING_LABELS) as ReminderTimingPreset[]).map((k) => (
                <option key={k} value={k}>
                  {REMINDER_TIMING_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Delivery channel</label>
            <select
              value={deal.reminder_config?.deliveryMethod || 'in_app_email_draft'}
              onChange={(e) =>
                handleReminderPrefUpdate({ deliveryMethod: e.target.value as ReminderDeliveryMethod })
              }
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:outline-none"
            >
              {(Object.keys(REMINDER_DELIVERY_LABELS) as ReminderDeliveryMethod[]).map((k) => (
                <option key={k} value={k}>
                  {REMINDER_DELIVERY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Frequency</label>
            <select
              value={deal.reminder_config?.frequency || 'every_3_days'}
              onChange={(e) =>
                handleReminderPrefUpdate({ frequency: e.target.value as ReminderFrequency })
              }
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:outline-none"
            >
              {(Object.keys(REMINDER_FREQUENCY_LABELS) as ReminderFrequency[]).map((k) => (
                <option key={k} value={k}>
                  {REMINDER_FREQUENCY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Mode</label>
            <select
              value={deal.reminder_config?.mode || 'draft_only'}
              onChange={(e) =>
                handleReminderPrefUpdate({ mode: e.target.value as ReminderMode })
              }
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:outline-none"
            >
              {(Object.keys(REMINDER_MODE_LABELS) as ReminderMode[]).map((k) => (
                <option key={k} value={k}>
                  {REMINDER_MODE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Draft Composer */}
        <div className="rounded-xl bg-zinc-950/70 border border-white/[0.06] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={templateType}
                onChange={(e) => setTemplateType(e.target.value as typeof templateType)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] text-zinc-200 text-xs focus:outline-none"
              >
                <option value="payment_nudge">Polite Payment Nudge</option>
                <option value="overdue_escalation">Overdue Invoice Follow-Up</option>
                <option value="usage_renewal">Usage License Renewal Pitch</option>
                <option value="deliverable_checkin">Deliverable & Invoice Check-in</option>
              </select>

              <div className="inline-flex rounded-lg bg-zinc-900 border border-white/[0.08] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDraftChannel('email')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    draftChannel === 'email' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                  }`}
                >
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => setDraftChannel('dm')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    draftChannel === 'dm' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                  }`}
                >
                  WhatsApp / DM
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyAndLogDraft}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedDraft ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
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

          {draftChannel === 'email' && (
            <div className="text-xs font-mono text-zinc-300 border-b border-white/[0.06] pb-2">
              <span className="text-zinc-500">Subject:</span> {draft.subject}
            </div>
          )}
          <pre className="text-xs text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed">
            {draft.body}
          </pre>
        </div>
      </div>

      {/* Deal Activity & History Timeline */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-zinc-400" />
          <span>Deal History & Activity Log</span>
        </h2>

        {deal.history_log && deal.history_log.length > 0 ? (
          <div className="space-y-3">
            {deal.history_log.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start justify-between gap-3 p-3 rounded-lg bg-zinc-900/50 border border-white/[0.05] text-xs"
              >
                <div className="space-y-0.5">
                  <span className="text-zinc-200 font-medium block">{evt.summary}</span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    {evt.type.replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                  {new Date(evt.at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-400">No activity recorded yet.</p>
        )}
      </div>

      {/* Close Deal Modal */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0e1017] border border-white/[0.1] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Close / Archive Deal</h3>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCloseSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">Closure Outcome</label>
                <select
                  value={closureOutcome}
                  onChange={(e) => setClosureOutcome(e.target.value as DealClosureOutcome)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white"
                >
                  <option value="paid_closed">Paid & Completed Cleanly</option>
                  <option value="renewed">Completed & Renewed</option>
                  <option value="cancelled_no_pay">Cancelled / Campaign Dropped</option>
                  <option value="archived">Archived for Records</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-300 font-medium mb-1">Closure Note (Optional)</label>
                <textarea
                  rows={2}
                  value={closureNote}
                  onChange={(e) => setClosureNote(e.target.value)}
                  placeholder="e.g. Final UTR received, rights ended cleanly."
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white placeholder-zinc-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={closingDeal}
                  className="px-4 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0e1017] border border-white/[0.1] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Create Linked Renewal Deal</h3>
              <button
                type="button"
                onClick={() => setShowRenewModal(false)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Creates a linked follow-on deal for {deal.brand_name} and marks this record as Renewed.
            </p>
            <form onSubmit={handleRenewSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">Renewal Fee ({deal.currency})</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={renewAmount}
                  onChange={(e) => setRenewAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-300 font-medium mb-1">Extension Scope / Deliverables</label>
                <input
                  type="text"
                  value={renewDeliverables}
                  onChange={(e) => setRenewDeliverables(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Usage Type</label>
                  <select
                    value={renewUsageType}
                    onChange={(e) => setRenewUsageType(e.target.value as UsageType)}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white"
                  >
                    <option value="organic">Organic usage</option>
                    <option value="paid_ads">Paid ads only</option>
                    <option value="paid_and_organic">Paid + Organic</option>
                    <option value="none">None</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">Payment Due Date</label>
                  <input
                    type="date"
                    value={renewDueDate}
                    onChange={(e) => setRenewDueDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">License Start</label>
                  <input
                    type="date"
                    value={renewStartDate}
                    onChange={(e) => setRenewStartDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 font-medium mb-1">License End</label>
                  <input
                    type="date"
                    value={renewEndDate}
                    onChange={(e) => setRenewEndDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-white/[0.08] text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRenewModal(false)}
                  className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={renewing}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold"
                >
                  {renewing ? 'Creating...' : 'Create Renewal Deal'}
                </button>
              </div>
            </form>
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
