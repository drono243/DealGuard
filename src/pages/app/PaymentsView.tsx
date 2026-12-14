import React, { useState } from 'react';
import {
  CreditCard,
  ChevronRight,
  Mail,
  Copy,
  Check,
  X,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal } from '../../types';
import { generateFollowUpDraft } from '../../lib/dealLifecycle';

export const PaymentsView: React.FC = () => {
  const { deals, loading, metrics, updateDeal, logReminderPrepared } = useDeals();
  const { navigate } = useRouter();

  const [draftDeal, setDraftDeal] = useState<{ deal: DbDeal; overdue: boolean } | null>(null);
  const [draftChannel, setDraftChannel] = useState<'email' | 'dm'>('email');
  const [copiedDraft, setCopiedDraft] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Group deals
  const overdueDeals: DbDeal[] = [];
  const dueSoonDeals: DbDeal[] = [];
  const paidDeals: DbDeal[] = [];

  deals.forEach((deal) => {
    if (deal.payment_status === 'paid') {
      paidDeals.push(deal);
    } else if (
      deal.payment_status === 'overdue' ||
      (deal.payment_status === 'pending' && deal.payment_due_date && deal.payment_due_date < todayStr)
    ) {
      overdueDeals.push({ ...deal, payment_status: 'overdue' });
    } else {
      dueSoonDeals.push(deal);
    }
  });

  const handleMarkAsPaid = async (e: React.MouseEvent, dealId: string) => {
    e.stopPropagation();
    await updateDeal(dealId, { payment_status: 'paid', workflow_stage: 'paid' });
  };

  const openDraftModal = (e: React.MouseEvent, deal: DbDeal, overdue: boolean) => {
    e.stopPropagation();
    setDraftDeal({ deal, overdue });
    setDraftChannel('email');
    setCopiedDraft(false);
  };

  const activeDraft = draftDeal
    ? generateFollowUpDraft(
        draftDeal.deal,
        draftDeal.overdue ? 'overdue_escalation' : 'payment_nudge',
        draftChannel
      )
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
      draftDeal.deal.id,
      draftChannel === 'dm' ? 'DM Payment Follow-Up' : 'Email Payment Follow-Up'
    );
    setTimeout(() => setCopiedDraft(false), 1800);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
          Payment visibility & invoice tracking
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1">
          Monitor unpaid invoices, surface overdue dates early, and prepare polite follow-up messages. Brands settle payouts directly with you.
        </p>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-secondary)]">
            Total outstanding
          </div>
          <div className="text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(metrics.outstandingAmount)}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {overdueDeals.length + dueSoonDeals.length} pending brand invoice{overdueDeals.length + dueSoonDeals.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--danger-text)] flex items-center justify-between">
            <span>Overdue amount</span>
            {metrics.overdueCount > 0 && <AlertTriangle className="w-4 h-4" />}
          </div>
          <div className="text-[24px] font-semibold text-[var(--danger-text)] tabular-nums">
            {formatCurrency(metrics.overdueAmount)}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {metrics.overdueCount} invoice{metrics.overdueCount === 1 ? '' : 's'} past agreed due date
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--success-text)]">
            Recorded as paid
          </div>
          <div className="text-[24px] font-semibold text-[var(--success-text)] tabular-nums">
            {formatCurrency(metrics.paidAmount)}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {paidDeals.length} invoice{paidDeals.length === 1 ? '' : 's'} marked paid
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
      ) : deals.length === 0 ? (
        <div className="dg-card p-10 sm:p-12 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
              No payments to track yet.
            </h3>
            <p className="text-[14px] text-[var(--text-secondary)]">
              When you add brand deals with payment due dates, they will automatically appear here.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 1. OVERDUE SECTION */}
          {overdueDeals.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--danger-text)]" />
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                    Overdue ({overdueDeals.length})
                  </h2>
                </div>
                <span className="text-[13px] font-medium text-[var(--danger-text)] tabular-nums">
                  {formatCurrency(overdueDeals.reduce((s, d) => s + Number(d.deal_amount), 0))} overdue
                </span>
              </div>

              <div className="dg-card border-[var(--danger-border)] divide-y divide-[var(--border)] overflow-hidden">
                {overdueDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--danger-bg)]/35 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="font-semibold text-[14px] text-[var(--danger-text)] tabular-nums">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Was due on <span className="text-[var(--danger-text)] font-medium">{deal.payment_due_date}</span>
                        {deal.deliverables ? ` · ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal, true)}
                        className="dg-btn dg-btn-sm dg-btn-secondary"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Draft reminder</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkAsPaid(e, deal.id)}
                        className="dg-btn dg-btn-sm dg-btn-secondary text-[var(--success-text)] border-[var(--success-border)] bg-[var(--success-bg)]/60 hover:bg-[var(--success-bg)]"
                      >
                        Mark as paid
                      </button>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. DUE SOON / PENDING SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--warning-text)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Due soon & pending ({dueSoonDeals.length})
                </h2>
              </div>
              <span className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                {formatCurrency(dueSoonDeals.reduce((s, d) => s + Number(d.deal_amount), 0))} scheduled
              </span>
            </div>

            {dueSoonDeals.length === 0 ? (
              <div className="dg-card p-6 text-center text-[13px] text-[var(--text-muted)]">
                No invoices currently pending.
              </div>
            ) : (
              <div className="dg-card divide-y divide-[var(--border)] overflow-hidden">
                {dueSoonDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="font-medium text-[14px] text-[var(--text-secondary)] tabular-nums">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Due <span className="text-[var(--text-secondary)] font-medium">{deal.payment_due_date || 'No due date'}</span>
                        {deal.deliverables ? ` · ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal, false)}
                        className="dg-btn dg-btn-sm dg-btn-secondary"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Draft reminder</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkAsPaid(e, deal.id)}
                        className="dg-btn dg-btn-sm dg-btn-secondary"
                      >
                        Mark as paid
                      </button>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. PAID SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Paid ({paidDeals.length})
                </h2>
              </div>
              <span className="text-[13px] font-medium text-[var(--success-text)] tabular-nums">
                {formatCurrency(metrics.paidAmount)} recorded
              </span>
            </div>

            {paidDeals.length === 0 ? (
              <div className="dg-card p-6 text-center text-[13px] text-[var(--text-muted)]">
                No completed payments recorded yet.
              </div>
            ) : (
              <div className="dg-card divide-y divide-[var(--border)] overflow-hidden">
                {paidDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="text-[14px] text-[var(--text-secondary)] tabular-nums">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                        <span className="dg-badge dg-badge-success">Paid</span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                        {deal.deliverables || 'Sponsorship deliverables fulfilled'}
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-[var(--text-muted)] self-end sm:self-center" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reminder Draft Modal */}
      {draftDeal && activeDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="dg-modal-panel w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
                  Follow-up draft — {draftDeal.deal.brand_name}
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Copy and send from your email or DM client. DealGuard does not send automated emails.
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
                Email format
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
                WhatsApp / DM format
              </button>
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
