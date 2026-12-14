import React from 'react';
import {
  Shield,
  Clock,
  AlertTriangle,
  ChevronRight,
  CheckCircle2,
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
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
          Usage rights & ad licensing
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1">
          Track brand license windows, prevent unauthorized content usage, and spot renewal opportunities.
        </p>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--warning-text)]">
            Expiring soon (≤30d)
          </div>
          <div className="text-[24px] font-semibold text-[var(--warning-text)] tabular-nums">
            {expiringSoon.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Licenses requiring extension or ad-takedown verification
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--success-text)]">
            Active licenses
          </div>
          <div className="text-[24px] font-semibold text-[var(--success-text)] tabular-nums">
            {activeUsage.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Legally licensed content in active run
          </div>
        </div>

        <div className="dg-card p-5 space-y-1.5">
          <div className="text-[13px] font-medium text-[var(--text-secondary)]">
            Expired
          </div>
          <div className="text-[24px] font-semibold text-[var(--text-primary)] tabular-nums">
            {expiredUsage.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Rights ended — brand cannot run paid ads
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
      ) : usageDeals.length === 0 ? (
        <div className="dg-card p-10 sm:p-12 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <Shield className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
              No usage rights tracked yet.
            </h3>
            <p className="text-[14px] text-[var(--text-secondary)]">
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
                <AlertTriangle className="w-4 h-4 text-[var(--warning-text)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Expiring soon ({expiringSoon.length})
                </h2>
              </div>

              <div className="dg-card border-[var(--warning-border)] divide-y divide-[var(--border)] overflow-hidden">
                {expiringSoon.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--warning-bg)]/35 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="dg-badge dg-badge-neutral capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Window: {deal.usage_start_date || 'Start'} → {deal.usage_end_date}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="dg-badge dg-badge-warning tabular-nums">
                        {daysRemaining === 0 ? 'Expires today' : `${daysRemaining} days remaining`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. ACTIVE LICENSES */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" />
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                Active licenses ({activeUsage.length})
              </h2>
            </div>

            {activeUsage.length === 0 ? (
              <div className="dg-card p-6 text-center text-[13px] text-[var(--text-muted)]">
                No currently active licenses over 30 days.
              </div>
            ) : (
              <div className="dg-card divide-y divide-[var(--border)] overflow-hidden">
                {activeUsage.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-primary)]">{deal.brand_name}</span>
                        <span className="dg-badge dg-badge-neutral capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Valid until: <span className="text-[var(--text-secondary)] font-medium">{deal.usage_end_date || 'Perpetual'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="dg-badge dg-badge-success tabular-nums">
                        {daysRemaining === 999 ? 'Active' : `${daysRemaining} days remaining`}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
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
                <Clock className="w-4 h-4 text-[var(--text-muted)]" />
                <h2 className="text-[16px] font-semibold text-[var(--text-secondary)] tabular-nums">
                  Expired licenses ({expiredUsage.length})
                </h2>
              </div>

              <div className="dg-card divide-y divide-[var(--border)] overflow-hidden">
                {expiredUsage.map(({ deal, daysRemaining }) => (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[15px] text-[var(--text-secondary)]">{deal.brand_name}</span>
                        <span className="dg-badge dg-badge-neutral capitalize">
                          {deal.usage_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                        License ended on {deal.usage_end_date} ({Math.abs(daysRemaining)} days ago)
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                      <span className="dg-badge dg-badge-neutral">Expired</span>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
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
