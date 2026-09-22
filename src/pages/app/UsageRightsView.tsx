import React from 'react';
import {
  Shield,
  Clock,
  AlertTriangle,
  Calendar,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal } from '../../types';

export const UsageRightsView: React.FC = () => {
  const { deals, loading } = useDeals();
  const { navigate } = useRouter();

  const todayStr = new Date().toISOString().split('T')[0];

  // Filter only deals that have usage rights
  const usageDeals = deals.filter((d) => d.usage_type !== 'none' || d.usage_end_date);

  const expiringSoon: { deal: DbDeal; daysRemaining: number }[] = [];
  const activeUsage: { deal: DbDeal; daysRemaining: number }[] = [];
  const expiredUsage: { deal: DbDeal; daysRemaining: number }[] = [];

  usageDeals.forEach((deal) => {
    if (!deal.usage_end_date) {
      activeUsage.push({ deal, daysRemaining: 999 });
      return;
    }
    const diffTime = new Date(deal.usage_end_date).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      expiredUsage.push({ deal, daysRemaining: diffDays });
    } else if (diffDays <= 30) {
      expiringSoon.push({ deal, daysRemaining: diffDays });
    } else {
      activeUsage.push({ deal, daysRemaining: diffDays });
    }
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Usage Rights & Ad Licensing
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Track brand license windows, prevent unauthorized content usage, and spot renewal opportunities.
        </p>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
            Expiring Soon (≤30d)
          </div>
          <div className="text-2xl font-semibold text-amber-400 font-mono">
            {expiringSoon.length}
          </div>
          <div className="text-xs text-zinc-400">
            Licenses requiring extension or ad-takedown verification
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Active Licenses
          </div>
          <div className="text-2xl font-semibold text-emerald-400 font-mono">
            {activeUsage.length}
          </div>
          <div className="text-xs text-zinc-400">
            Legally licensed content in active run
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-1">
          <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Expired
          </div>
          <div className="text-2xl font-semibold text-zinc-300 font-mono">
            {expiredUsage.length}
          </div>
          <div className="text-xs text-zinc-400">
            Rights ended — brand cannot run paid ads
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="p-12 text-center rounded-xl bg-[#0d0f14] border border-white/[0.06]">
          <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-zinc-400 font-mono mt-3">Loading usage rights...</p>
        </div>
      ) : usageDeals.length === 0 ? (
        /* Empty State mandated in Section 19 */
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <Shield className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-white">
              No usage rights tracked yet.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400">
              When you add brand deals with advertising or organic usage windows, their licensing timeline will be tracked here.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 1. EXPIRING SOON */}
          {expiringSoon.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-amber-300">
                  Expiring Soon ({expiringSoon.length})
                </h2>
              </div>

              <div className="rounded-xl bg-[#0d0f14] border border-amber-500/20 divide-y divide-white/[0.05] overflow-hidden shadow-lg">
                {expiringSoon.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-amber-500/5 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1 font-mono">
                        Window: {deal.usage_start_date || 'Start'} → {deal.usage_end_date}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        {daysRemaining === 0 ? 'Expires today' : `${daysRemaining} days remaining`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. ACTIVE LICENSES */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-zinc-300">
                Active Licenses ({activeUsage.length})
              </h2>
            </div>

            {activeUsage.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#0d0f14] border border-white/[0.06] text-center text-xs text-zinc-400 font-mono">
                No currently active licenses over 30 days.
              </div>
            ) : (
              <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
                {activeUsage.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">{deal.brand_name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1 font-mono">
                        Valid until: <span className="text-zinc-200">{deal.usage_end_date || 'Perpetual'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <span className="text-xs font-mono text-emerald-400 px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">
                        {daysRemaining === 999 ? 'Active' : `${daysRemaining} days remaining`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. EXPIRED LICENSES */}
          {expiredUsage.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-zinc-500" />
                <h2 className="text-sm font-mono uppercase tracking-wider font-semibold text-zinc-400">
                  Expired Licenses ({expiredUsage.length})
                </h2>
              </div>

              <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden opacity-75">
                {expiredUsage.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-300">{deal.brand_name}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-1 font-mono">
                        License ended on {deal.usage_end_date} ({Math.abs(daysRemaining)} days ago)
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <span className="text-[11px] font-mono text-zinc-500">
                        Expired
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-600" />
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
