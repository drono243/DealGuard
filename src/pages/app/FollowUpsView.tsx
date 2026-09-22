import React, { useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Calendar,
  AlertCircle,
  ChevronRight,
  ArrowRight,
  Check
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal } from '../../types';

export const FollowUpsView: React.FC = () => {
  const { deals, loading, markFollowUpDone } = useDeals();
  const { navigate } = useRouter();

  const [markingId, setMarkingId] = useState<string | null>(null);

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

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Brand Follow-ups
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Keep conversations warm, follow up on pending contracts, and protect deal momentum.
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
            Conversations needing a message or reply today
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
            Follow-up dates that have slipped past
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
            Check-ins planned for future dates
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
        /* Empty state mandated in Section 19 */
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-white">
              No follow-ups scheduled.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400">
              Set follow-up dates when logging deals to ensure agreements, edits, and invoices never go quiet.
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
                {overdueFollowUps.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-rose-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="font-mono text-zinc-300">{formatCurrency(deal.deal_amount)}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 capitalize">
                          {deal.deal_status}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Follow-up was scheduled for: <span className="font-mono text-rose-300 font-semibold">{deal.follow_up_date}</span>
                        {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={(e) => handleMarkDone(e, deal.id)}
                        disabled={markingId === deal.id}
                        className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Mark done</span>
                      </button>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    </div>
                  </div>
                ))}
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
                {todayFollowUps.map((deal) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-blue-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="font-mono text-zinc-300">{formatCurrency(deal.deal_amount)}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 capitalize">
                          {deal.deal_status}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Scheduled for: <span className="font-mono text-blue-300 font-semibold">Today</span>
                        {deal.deliverables ? ` • ${deal.deliverables}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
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
                ))}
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
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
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
    </div>
  );
};
