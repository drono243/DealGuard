import React, { useState } from 'react';
import {
  CreditCard,
  ChevronRight,
  Mail,
  Copy,
  Check,
  X,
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
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Payment Visibility & Invoice Tracking
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Monitor unpaid invoices, surface overdue dates early, and prepare polite follow-up messages. Brands settle payouts directly with you.
        </p>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Total Outstanding
          </div>
          <div className="text-2xl font-semibold text-white font-mono">
            {formatCurrency(metrics.outstandingAmount)}
          </div>
          <div className="text-xs text-zinc-400">
            {overdueDeals.length + dueSoonDeals.length} pending brand invoice{overdueDeals.length + dueSoonDeals.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-rose-400 flex items-center justify-between">
            <span>Overdue Amount</span>
            {metrics.overdueCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </div>
          <div className="text-2xl font-semibold text-rose-400 font-mono">
            {formatCurrency(metrics.overdueAmount)}
          </div>
          <div className="text-xs text-zinc-400">
            {metrics.overdueCount} invoice{metrics.overdueCount === 1 ? '' : 's'} past agreed due date
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1.5">
          <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Recorded as Paid
          </div>
          <div className="text-2xl font-semibold text-emerald-400 font-mono">
            {formatCurrency(metrics.paidAmount)}
          </div>
          <div className="text-xs text-zinc-400">
            {paidDeals.length} invoice{paidDeals.length === 1 ? '' : 's'} marked paid
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="p-12 text-center rounded-xl bg-[#0d0f14] border border-white/[0.06]">
          <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-zinc-400 font-mono mt-3">Loading invoices...</p>
        </div>
      ) : deals.length === 0 ? (
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-white">
              No payments to track yet.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400">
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
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-rose-300">
                    Overdue ({overdueDeals.length})
                  </h2>
                </div>
                <span className="text-xs font-mono text-rose-400">
                  {formatCurrency(overdueDeals.reduce((s, d) => s + Number(d.deal_amount), 0))} overdue
                </span>
              </div>

              <div className="rounded-xl bg-[#0d0f14] border border-rose-500/20 divide-y divide-white/[0.05] overflow-hidden shadow-lg">
                {overdueDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-rose-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="font-mono font-medium text-rose-300">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Was due on <span className="font-mono text-rose-300 font-semibold">{deal.payment_due_date}</span>
                        {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Draft reminder</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkAsPaid(e, deal.id)}
                        className="px-3 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 text-xs font-medium transition-colors"
                      >
                        Mark as paid
                      </button>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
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
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-zinc-300">
                  Due soon & Pending ({dueSoonDeals.length})
                </h2>
              </div>
              <span className="text-xs font-mono text-zinc-400">
                {formatCurrency(dueSoonDeals.reduce((s, d) => s + Number(d.deal_amount), 0))} scheduled
              </span>
            </div>

            {dueSoonDeals.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0d0f14] border border-white/[0.06] text-center text-xs text-zinc-400 font-mono">
                No invoices currently pending.
              </div>
            ) : (
              <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
                {dueSoonDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="font-mono font-medium text-zinc-200">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Due: <span className="font-mono text-zinc-300">{deal.payment_due_date || 'No due date'}</span>
                        {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/[0.08] text-xs font-medium transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Draft reminder</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkAsPaid(e, deal.id)}
                        className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-colors"
                      >
                        Mark as paid
                      </button>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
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
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-zinc-300">
                  Paid ({paidDeals.length})
                </h2>
              </div>
              <span className="text-xs font-mono text-emerald-400">
                {formatCurrency(metrics.paidAmount)} recorded
              </span>
            </div>

            {paidDeals.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0d0f14] border border-white/[0.06] text-center text-xs text-zinc-400 font-mono">
                No completed payments recorded yet.
              </div>
            ) : (
              <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
                {paidDeals.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm opacity-80"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-200">{deal.brand_name}</span>
                        <span className="font-mono text-zinc-300">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          Paid
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {deal.deliverables || 'Sponsorship deliverables fulfilled'}
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-zinc-600 self-end sm:self-center" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reminder Draft Modal */}
      {draftDeal && activeDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0e1017] border border-white/[0.1] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Follow-Up Draft — {draftDeal.deal.brand_name}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Copy and send from your email or DM client. DealGuard does not send automated emails.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftDeal(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex rounded-lg bg-zinc-900 border border-white/[0.08] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDraftChannel('email')}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  draftChannel === 'email' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                }`}
              >
                Email Format
              </button>
              <button
                type="button"
                onClick={() => setDraftChannel('dm')}
                className={`px-3 py-1 rounded-md cursor-pointer ${
                  draftChannel === 'dm' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                }`}
              >
                WhatsApp / DM Format
              </button>
            </div>

            <div className="rounded-xl bg-zinc-950 border border-white/[0.08] p-4 space-y-2.5 text-xs">
              {draftChannel === 'email' && (
                <div className="font-mono text-zinc-200 border-b border-white/[0.06] pb-2">
                  <span className="text-zinc-500">Subject:</span> {activeDraft.subject}
                </div>
              )}
              <pre className="text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed">
                {activeDraft.body}
              </pre>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDraftDeal(null)}
                className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCopyAndMarkPrepared}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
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
          </div>
        </div>
      )}
    </div>
  );
};
