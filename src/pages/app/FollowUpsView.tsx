import React, { useState } from 'react';
import {
  Clock,
  ChevronRight,
  Check,
  Mail,
  Copy,
  X,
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
      <div className="text-[11px] text-zinc-500 mt-1 flex flex-wrap items-center gap-2">
        <span>{REMINDER_DELIVERY_LABELS[cfg.deliveryMethod]}</span>
        <span>•</span>
        <span>{REMINDER_FREQUENCY_LABELS[cfg.frequency]}</span>
        {cfg.lastPreparedAt && (
          <>
            <span>•</span>
            <span className="text-emerald-400/90">
              Draft prepared {new Date(cfg.lastPreparedAt).toLocaleDateString()}
            </span>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Brand Follow-Ups & Reminder Queue
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Track scheduled check-ins and prepare polite email or DM drafts in one click. You decide when and what to send.
        </p>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-blue-400">
            Due Today
          </div>
          <div className="text-2xl font-semibold text-blue-400 font-mono">
            {todayFollowUps.length}
          </div>
          <div className="text-xs text-zinc-400">
            Check-ins scheduled for today
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-rose-400">
            Overdue Follow-ups
          </div>
          <div className="text-2xl font-semibold text-rose-400 font-mono">
            {overdueFollowUps.length}
          </div>
          <div className="text-xs text-zinc-400">
            Follow-up dates past schedule
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Scheduled Upcoming
          </div>
          <div className="text-2xl font-semibold text-zinc-200 font-mono">
            {upcomingFollowUps.length}
          </div>
          <div className="text-xs text-zinc-400">
            Reminders queued for upcoming dates
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="p-12 text-center rounded-xl bg-[#0d0f14] border border-white/[0.06]">
          <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-zinc-400 font-mono mt-3">Loading follow-ups...</p>
        </div>
      ) : followUpDeals.length === 0 ? (
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-white">
              No follow-ups scheduled.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400">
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
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-rose-300">
                  Overdue Follow-ups ({overdueFollowUps.length})
                </h2>
              </div>

              <div className="rounded-xl bg-[#0d0f14] border border-rose-500/20 divide-y divide-white/[0.05] overflow-hidden shadow-lg">
                {overdueFollowUps.map((deal) => {
                  const effective = computeEffectiveDealStage(deal, todayStr);
                  return (
                    <div
                      key={deal.id}
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="p-4 hover:bg-rose-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                          <span className="font-mono text-zinc-300">{formatCurrency(deal.deal_amount)}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            {effective.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-1">
                          Follow-up due: <span className="font-mono text-rose-300 font-semibold">{deal.follow_up_date}</span>
                          {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                        </div>
                        {renderReminderMeta(deal)}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={(e) => openDraftModal(e, deal)}
                          className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Prepare draft</span>
                        </button>
                        <button
                          onClick={(e) => handleMarkDone(e, deal.id)}
                          disabled={markingId === deal.id}
                          className="px-3 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/[0.08] text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Mark done</span>
                        </button>
                        <ChevronRight className="w-4 h-4 text-zinc-500" />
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
              <span className="w-2 h-2 rounded-full bg-blue-400" />
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-blue-300">
                Follow Up Today ({todayFollowUps.length})
              </h2>
            </div>

            {todayFollowUps.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0d0f14] border border-white/[0.06] text-center text-xs text-zinc-400 font-mono">
                No conversations scheduled for today.
              </div>
            ) : (
              <div className="rounded-xl bg-[#0d0f14] border border-blue-500/20 divide-y divide-white/[0.05] overflow-hidden shadow-lg">
                {todayFollowUps.map((deal) => {
                  const effective = computeEffectiveDealStage(deal, todayStr);
                  return (
                    <div
                      key={deal.id}
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="p-4 hover:bg-blue-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                          <span className="font-mono text-zinc-300">{formatCurrency(deal.deal_amount)}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            {effective.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-1">
                          Scheduled for: <span className="font-mono text-blue-300 font-semibold">Today</span>
                          {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                        </div>
                        {renderReminderMeta(deal)}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={(e) => openDraftModal(e, deal)}
                          className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Prepare draft</span>
                        </button>
                        <button
                          onClick={(e) => handleMarkDone(e, deal.id)}
                          disabled={markingId === deal.id}
                          className="px-3 py-1 rounded bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20 text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5 text-blue-400" />
                          <span>Mark done</span>
                        </button>
                        <ChevronRight className="w-4 h-4 text-zinc-500" />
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
                <span className="w-2 h-2 rounded-full bg-zinc-400" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-zinc-300">
                  Upcoming Follow-ups ({upcomingFollowUps.length})
                </h2>
              </div>

              <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
                {upcomingFollowUps.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="font-mono text-zinc-300">{formatCurrency(deal.deal_amount)}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1 font-mono">
                        Scheduled for: <span className="text-zinc-200">{deal.follow_up_date}</span>
                      </div>
                      {renderReminderMeta(deal)}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={(e) => openDraftModal(e, deal)}
                        className="px-3 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/[0.08] text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Prepare draft</span>
                      </button>
                      <button
                        onClick={(e) => handleMarkDone(e, deal.id)}
                        disabled={markingId === deal.id}
                        className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-colors"
                      >
                        Mark done
                      </button>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0e1017] border border-white/[0.1] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Follow-Up Draft — {draftDeal.brand_name}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Copy into your email or DM client and mark prepared to keep your deal timeline accurate.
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

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={templateType}
                onChange={(e) => setTemplateType(e.target.value as typeof templateType)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/[0.08] text-zinc-200 text-xs focus:outline-none"
              >
                <option value="payment_nudge">Polite Payment Nudge</option>
                <option value="overdue_escalation">Overdue Invoice Follow-Up</option>
                <option value="usage_renewal">Usage License Renewal</option>
                <option value="deliverable_checkin">Deliverable Check-in</option>
              </select>

              <div className="inline-flex rounded-lg bg-zinc-900 border border-white/[0.08] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDraftChannel('email')}
                  className={`px-3 py-1 rounded-md cursor-pointer ${
                    draftChannel === 'email' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                  }`}
                >
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => setDraftChannel('dm')}
                  className={`px-3 py-1 rounded-md cursor-pointer ${
                    draftChannel === 'dm' ? 'bg-zinc-800 text-white font-medium' : 'text-zinc-400'
                  }`}
                >
                  WhatsApp / DM
                </button>
              </div>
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
