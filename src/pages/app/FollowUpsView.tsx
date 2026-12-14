import React, { useState } from 'react';
import {
  Clock,
  ChevronRight,
  Check,
  Mail,
  Copy,
  X,
  AlertTriangle,
  Calendar,
  ChevronDown,
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal } from '../../types';
import {
  computeEffectiveDealStage,
  generateFollowUpDraft,
  REMINDER_DELIVERY_LABELS,
  REMINDER_FREQUENCY_LABELS,
} from '../../lib/dealLifecycle';

export const FollowUpsView: React.FC = () => {
  const { deals, loading, markFollowUpDone, logReminderPrepared } = useDeals();
  const { navigate } = useRouter();

  const [markingId, setMarkingId] = useState<string | null>(null);
  const [draftDeal, setDraftDeal] = useState<DbDeal | null>(null);
  const [templateType, setTemplateType] = useState<
    'payment_nudge' | 'overdue_escalation' | 'usage_renewal' | 'deliverable_checkin'
  >('payment_nudge');
  const [draftChannel, setDraftChannel] = useState<'email' | 'dm'>('email');
  const [copiedDraft, setCopiedDraft] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const followUpDeals = deals.filter(
    (d) => d.follow_up_date && d.deal_status !== 'completed' && d.deal_status !== 'cancelled'
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const todayFollowUps: DbDeal[] = [];
  const upcomingFollowUps: DbDeal[] = [];
  const overdueFollowUps: DbDeal[] = [];

  followUpDeals.forEach((deal) => {
    if (!deal.follow_up_date) return;
    if (deal.follow_up_date === todayStr) {
      todayFollowUps.push(deal);
    } else if (deal.follow_up_date < todayStr) {
      overdueFollowUps.push(deal);
    } else {
      upcomingFollowUps.push(deal);
    }
  });

  const handleMarkDone = async (e: React.MouseEvent, dealId: string) => {
    e.stopPropagation();
    setMarkingId(dealId);
    await markFollowUpDone(dealId);
    setMarkingId(null);
  };

  const openDraftModal = (e: React.MouseEvent, deal: DbDeal) => {
    e.stopPropagation();
    setDraftDeal(deal);
    const effective = computeEffectiveDealStage(deal, todayStr);
    if (effective.stage === 'overdue') {
      setTemplateType('overdue_escalation');
    } else if (effective.stage === 'rights_expiring') {
      setTemplateType('usage_renewal');
    } else {
      setTemplateType('payment_nudge');
    }
    setDraftChannel(deal.reminder_config?.deliveryMethod === 'whatsapp_dm_draft' ? 'dm' : 'email');
    setCopiedDraft(false);
  };

  const activeDraft = draftDeal
    ? generateFollowUpDraft(draftDeal, templateType, draftChannel)
    : null;

  const handleCopyAndMarkPrepared = async () => {
    if (!draftDeal || !activeDraft) return;
    const text =
      draftChannel === 'email'
        ? `Subject: ${activeDraft.subject}\n\n${activeDraft.body}`
        : activeDraft.body;
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedDraft(true);
    await logReminderPrepared(
      draftDeal.id,
      draftChannel === 'dm' ? 'DM Follow-Up Draft' : 'Email Follow-Up Draft'
    );
    setTimeout(() => setCopiedDraft(false), 1800);
  };

  const renderReminderMeta = (deal: DbDeal) => {
    const cfg = deal.reminder_config;
    if (!cfg) return null;
    return (
      <div className="text-[12px] text-[var(--text-muted)] mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span>{REMINDER_DELIVERY_LABELS[cfg.deliveryMethod]}</span>
        <span>·</span>
        <span>{REMINDER_FREQUENCY_LABELS[cfg.frequency]}</span>
        {cfg.lastPreparedAt && (
          <>
            <span>·</span>
            <span className="text-[var(--success-text)] font-medium tabular-nums">
              Draft prepared {new Date(cfg.lastPreparedAt).toLocaleDateString()}
            </span>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
          Brand follow-ups & reminder queue
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1">
          Track scheduled check-ins and prepare polite email or DM drafts in one click. You decide when and what to send.
        </p>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--accent)]">
            Due today
          </div>
          <div className="text-[24px] font-semibold text-[var(--accent)] tabular-nums">
            {todayFollowUps.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Check-ins scheduled for today
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--danger-text)]">
            Overdue follow-ups
          </div>
          <div className="text-[24px] font-semibold text-[var(--danger-text)] tabular-nums">
            {overdueFollowUps.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Follow-up dates past schedule
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-secondary)]">
            Scheduled upcoming
          </div>
          <div className="text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {upcomingFollowUps.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Reminders queued for upcoming dates
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="dg-card p-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="dg-skeleton h-16 w-full" />
          ))}
        </div>
      ) : followUpDeals.length === 0 ? (
        <div className="dg-card p-10 sm:p-12 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
              No follow-ups scheduled.
            </h3>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Set follow-up dates and preferred delivery channels on your brand deals to prepare drafts here automatically.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 1. OVERDUE FOLLOW-UPS */}
          {overdueFollowUps.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--danger-text)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Overdue follow-ups ({overdueFollowUps.length})
                </h2>
              </div>

              <div className="dg-card border-[var(--danger-border)] divide-y divide-[var(--border)] overflow-hidden">
                {overdueFollowUps.map((deal) => {
                  const effective = computeEffectiveDealStage(deal, todayStr);
                  return (
                    <div
                      key={deal.id}
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="p-4 sm:p-5 hover:bg-[var(--danger-bg)]/35 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                          <span className="text-[14px] font-medium text-[var(--text-secondary)] tabular-nums">{formatCurrency(deal.deal_amount)}</span>
                          <span className="dg-badge dg-badge-neutral">{effective.label}</span>
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                          Follow-up due <span className="text-[var(--danger-text)] font-medium">{deal.follow_up_date}</span>
                          {deal.deliverables ? ` · ${deal.deliverables}` : ''}
                        </div>
                        {renderReminderMeta(deal)}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={(e) => openDraftModal(e, deal)}
                          className="dg-btn dg-btn-sm dg-btn-secondary"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Prepare draft</span>
                        </button>
                        <button
                          onClick={(e) => handleMarkDone(e, deal.id)}
                          disabled={markingId === deal.id}
                          className="dg-btn dg-btn-sm dg-btn-secondary"
                        >
                          <Check className="w-3.5 h-3.5 text-[var(--success-text)]" />
                          <span>Mark done</span>
                        </button>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. TODAY FOLLOW-UPS */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                Follow up today ({todayFollowUps.length})
              </h2>
            </div>

            {todayFollowUps.length === 0 ? (
              <div className="dg-card p-6 text-center text-[13px] text-[var(--text-muted)]">
                No conversations scheduled for today.
              </div>
            ) : (
              <div className="dg-card border-[var(--accent-border)] divide-y divide-[var(--border)] overflow-hidden">
                {todayFollowUps.map((deal) => {
                  const effective = computeEffectiveDealStage(deal, todayStr);
                  return (
                    <div
                      key={deal.id}
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="p-4 sm:p-5 hover:bg-[var(--accent-soft)]/50 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                          <span className="text-[14px] font-medium text-[var(--text-secondary)] tabular-nums">{formatCurrency(deal.deal_amount)}</span>
                          <span className="dg-badge dg-badge-neutral">{effective.label}</span>
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)] mt-1">
                          Scheduled for <span className="text-[var(--accent)] font-medium">Today</span>
                          {deal.deliverables ? ` · ${deal.deliverables}` : ''}
                        </div>
                        {renderReminderMeta(deal)}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={(e) => openDraftModal(e, deal)}
                          className="dg-btn dg-btn-sm dg-btn-secondary"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Prepare draft</span>
                        </button>
                        <button
                          onClick={(e) => handleMarkDone(e, deal.id)}
                          disabled={markingId === deal.id}
                          className="dg-btn dg-btn-sm dg-btn-primary"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Mark done</span>
                        </button>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. UPCOMING FOLLOW-UPS */}
          {upcomingFollowUps.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Upcoming follow-ups ({upcomingFollowUps.length})
                </h2>
              </div>

              <div className="dg-card divide-y divide-[var(--border)] overflow-hidden">
                {upcomingFollowUps.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="text-[14px] text-[var(--text-secondary)] tabular-nums">{formatCurrency(deal.deal_amount)}</span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Scheduled for <span className="text-[var(--text-secondary)] font-medium">{deal.follow_up_date}</span>
                      </div>
                      {renderReminderMeta(deal)}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal)}
                        className="dg-btn dg-btn-sm dg-btn-secondary"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Prepare draft</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkDone(e, deal.id)}
                        disabled={markingId === deal.id}
                        className="dg-btn dg-btn-sm dg-btn-secondary"
                      >
                        Mark done
                      </button>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Follow-Up Draft Composer Modal */}
      {draftDeal && activeDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="dg-modal-panel w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
                  Follow-up draft — {draftDeal.brand_name}
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Copy into your email or DM client and mark prepared to keep your deal timeline accurate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftDeal(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative">
                <select
                  value={templateType}
                  onChange={(e) => setTemplateType(e.target.value as typeof templateType)}
                  className="dg-select h-9 text-[13px]"
                >
                  <option value="payment_nudge">Polite Payment Nudge</option>
                  <option value="overdue_escalation">Overdue Invoice Follow-Up</option>
                  <option value="usage_renewal">Usage License Renewal</option>
                  <option value="deliverable_checkin">Deliverable Check-in</option>
                </select>
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="inline-flex rounded-lg bg-[var(--bg-surface-raised)] border border-[var(--border)] p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setDraftChannel('email')}
                  className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                    draftChannel === 'email'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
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
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  WhatsApp / DM
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] p-4 space-y-2.5">
              {draftChannel === 'email' && (
                <div className="text-[13px] font-medium text-[var(--text-primary)] border-b border-[var(--border)] pb-2.5">
                  <span className="text-[var(--text-muted)] mr-1.5">Subject:</span> {activeDraft.subject}
                </div>
              )}
              <pre className="text-[13px] text-[var(--text-secondary)] whitespace-pre-wrap font-sans leading-relaxed">
                {activeDraft.body}
              </pre>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDraftDeal(null)}
                className="dg-btn dg-btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopyAndMarkPrepared}
                className="dg-btn dg-btn-primary"
              >
                {copiedDraft ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied & Logged!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy & Mark Draft Prepared</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
