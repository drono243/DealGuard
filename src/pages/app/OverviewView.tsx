import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  AlertTriangle,
  Shield,
  Clock,
  Plus,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  Circle,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useDeals } from '../../contexts/DealsContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useRouter, Link } from '../../contexts/RouterContext';
import { AddDealModal } from '../../components/AddDealModal';
import { UpgradeModal } from '../../components/UpgradeModal';
import { computeEffectiveDealStage } from '../../lib/dealLifecycle';

export const OverviewView: React.FC = () => {
  const { user, profile } = useAuth();
  const { deals, loading, metrics } = useDeals();
  const { subscription, trialRemainingLabel, trialDaysRemaining } = useSubscription();
  const { navigate } = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const onboardingStorageKey = `dealguard_onboarding_dismissed_${user?.id || 'anon'}`;
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  useEffect(() => {
    try {
      setOnboardingDismissed(localStorage.getItem(onboardingStorageKey) === 'true');
    } catch {
      setOnboardingDismissed(false);
    }
  }, [onboardingStorageKey]);

  const handleDismissOnboarding = () => {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem(onboardingStorageKey, 'true');
    } catch {
      // ignore storage failures
    }
  };

  // Time-aware greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const name =
    profile?.full_name?.split(' ')[0] ||
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Creator';

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Guided 4-step creator onboarding checklist
  const onboardingSteps = [
    {
      id: 'add_deal',
      title: 'Add or import your first brand deal',
      description: 'Log manually or upload a PDF brief/contract to pre-fill details.',
      done: deals.length > 0,
      actionLabel: 'Add deal',
      onClick: () => setIsAddModalOpen(true),
    },
    {
      id: 'payment_terms',
      title: 'Set deal amount & invoice due date',
      description: 'Track Net-15/30/45 schedules so invoices never slip quietly.',
      done: deals.some((d) => Boolean(d.payment_due_date) && Number(d.deal_amount) > 0),
      actionLabel: 'Review deals',
      onClick: () => (deals.length > 0 ? navigate(`/app/deals/${deals[0].id}`) : setIsAddModalOpen(true)),
    },
    {
      id: 'usage_rights',
      title: 'Define licensing & usage window',
      description: 'Record organic or paid whitelisting end dates for renewals.',
      done: deals.some((d) => d.usage_type !== 'none' || Boolean(d.usage_end_date)),
      actionLabel: 'Usage rights',
      onClick: () => navigate('/app/usage-rights'),
    },
    {
      id: 'follow_up',
      title: 'Schedule & prepare a follow-up reminder',
      description: 'Choose email or DM drafts and set a reminder cadence.',
      done: deals.some((d) => Boolean(d.follow_up_date) || Boolean(d.reminder_config?.lastPreparedAt)),
      actionLabel: 'Follow-ups',
      onClick: () => navigate('/app/follow-ups'),
    },
  ];
  const completedStepsCount = onboardingSteps.filter((s) => s.done).length;
  const showOnboardingCard = !loading && !onboardingDismissed && completedStepsCount < onboardingSteps.length;

  // Urgent attention deals: overdue payments, expiring usage within 14 days, follow-up today
  const urgentDeals = deals.filter((d) => {
    if (d.deal_status === 'cancelled' || d.deal_status === 'completed') return false;
    const isOverdue =
      d.payment_status === 'overdue' ||
      (d.payment_status === 'pending' && d.payment_due_date && d.payment_due_date < todayStr);
    const isExpiringSoon =
      d.usage_end_date &&
      d.usage_type !== 'none' &&
      new Date(d.usage_end_date).getTime() - new Date(todayStr).getTime() <= 14 * 24 * 60 * 60 * 1000 &&
      new Date(d.usage_end_date).getTime() >= new Date(todayStr).getTime();
    const isFollowUpDue = d.follow_up_date && d.follow_up_date <= todayStr;
    return isOverdue || isExpiringSoon || isFollowUpDue;
  });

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
    <div className="space-y-8">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
            {getGreeting()}, {name}.
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1">
            Here is your deal visibility, invoice timelines, and upcoming follow-ups.
          </p>
        </div>

        <button
          id="overview-add-deal-btn"
          onClick={() => setIsAddModalOpen(true)}
          className="dg-btn dg-btn-primary shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Deal</span>
        </button>
      </div>

      {/* 7-Day Free Trial Indicator */}
      {subscription?.status === 'TRIALING' && (
        <div className="p-4 sm:p-5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--warning-border)] flex items-center justify-center text-[var(--warning-text)] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-[var(--text-primary)] text-[14px] tabular-nums">
                {trialRemainingLabel || `${trialDaysRemaining ?? 7} days left in your cardless trial`}
              </div>
              <p className="text-[var(--text-secondary)] text-[13px] mt-0.5 tabular-nums">
                ₹0 charged & no automatic billing during trial. Upgrade anytime to Monthly (₹399) or Yearly (₹3,599).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="dg-btn dg-btn-sm dg-btn-primary"
            >
              <span>Choose a Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Guided Onboarding Checklist */}
      {showOnboardingCard && (
        <div className="dg-card p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
                  Getting started checklist
                </h2>
                <span className="dg-badge dg-badge-success tabular-nums">
                  {completedStepsCount} of {onboardingSteps.length} complete
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                Follow these four steps to set up clear payment and usage tracking for your deals.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDismissOnboarding}
              className="text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0 px-2 py-1 rounded-md hover:bg-[var(--bg-surface-raised)] transition-colors"
              title="Dismiss setup guide"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hide guide</span>
            </button>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-raised)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${Math.round((completedStepsCount / onboardingSteps.length) * 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {onboardingSteps.map((step) => (
              <div
                key={step.id}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                  step.done
                    ? 'bg-[var(--success-bg)]/50 border-[var(--success-border)]'
                    : 'bg-[var(--bg-surface-raised)]/60 border-[var(--border)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`text-[13px] font-semibold leading-snug ${
                        step.done
                          ? 'text-[var(--text-secondary)] line-through decoration-[var(--success-text)]/40'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-muted)] leading-relaxed pl-6">
                    {step.description}
                  </p>
                </div>

                {!step.done && (
                  <div className="pl-6">
                    <button
                      type="button"
                      onClick={step.onClick}
                      className="text-[12px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Four Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => navigate('/app/payments')}
          className="dg-card-interactive p-5 cursor-pointer space-y-2 group"
        >
          <div className="flex items-center justify-between text-[13px] font-medium text-[var(--text-secondary)]">
            <span>Outstanding</span>
            <CreditCard className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors" />
          </div>
          <div className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
            {formatCurrency(metrics.outstandingAmount)}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Unpaid brand invoices tracked
          </div>
        </div>

        <div
          onClick={() => navigate('/app/payments')}
          className="dg-card-interactive p-5 cursor-pointer space-y-2 group"
        >
          <div className="flex items-center justify-between text-[13px] font-medium text-[var(--text-secondary)]">
            <span>Overdue</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                metrics.overdueCount > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--text-muted)]'
              }`}
            />
          </div>
          <div
            className={`text-[24px] font-semibold tracking-[-0.02em] tabular-nums ${
              metrics.overdueCount > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {metrics.overdueCount}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {metrics.overdueCount > 0
              ? `${formatCurrency(metrics.overdueAmount)} needs follow-up`
              : 'All tracked invoices on schedule'}
          </div>
        </div>

        <div
          onClick={() => navigate('/app/usage-rights')}
          className="dg-card-interactive p-5 cursor-pointer space-y-2 group"
        >
          <div className="flex items-center justify-between text-[13px] font-medium text-[var(--text-secondary)]">
            <span>Usage expiring</span>
            <Shield
              className={`w-4 h-4 ${
                metrics.usageExpiringCount > 0 ? 'text-[var(--warning-text)]' : 'text-[var(--text-muted)]'
              }`}
            />
          </div>
          <div
            className={`text-[24px] font-semibold tracking-[-0.02em] tabular-nums ${
              metrics.usageExpiringCount > 0 ? 'text-[var(--warning-text)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {metrics.usageExpiringCount}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Ending in next 30 days
          </div>
        </div>

        <div
          onClick={() => navigate('/app/follow-ups')}
          className="dg-card-interactive p-5 cursor-pointer space-y-2 group"
        >
          <div className="flex items-center justify-between text-[13px] font-medium text-[var(--text-secondary)]">
            <span>Follow-ups</span>
            <Clock
              className={`w-4 h-4 ${
                metrics.followUpsCount > 0 ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            />
          </div>
          <div
            className={`text-[24px] font-semibold tracking-[-0.02em] tabular-nums ${
              metrics.followUpsCount > 0 ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {metrics.followUpsCount}
          </div>
          <div className="text-[12px] text-[var(--text-muted)]">
            Drafts & check-ins due today
          </div>
        </div>
      </div>

      {/* Main content conditional: Empty state vs Real deals list */}
      {loading ? (
        <div className="dg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="dg-skeleton h-5 w-36" />
            <div className="dg-skeleton h-4 w-24" />
          </div>
          <div className="space-y-3 pt-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="dg-skeleton h-16 w-full" />
            ))}
          </div>
        </div>
      ) : deals.length === 0 ? (
        <div className="dg-card p-10 sm:p-12 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <CreditCard className="w-5 h-5" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
              Your deal tracker is empty.
            </h3>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed max-w-sm mx-auto">
              Add your first brand deal manually or import fields from a contract PDF to start tracking deadlines and usage rights.
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="dg-btn dg-btn-primary"
            >
              <span>Add your first deal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Action Needed Bar */}
          {urgentDeals.length > 0 && (
            <div className="dg-card border-[var(--warning-border)] bg-[var(--warning-bg)]/45 p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--warning-text)]" />
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {urgentDeals.length} deal{urgentDeals.length > 1 ? 's' : ''} require attention
                  </h3>
                </div>
                <span className="dg-badge dg-badge-warning">Priority</span>
              </div>

              <div className="space-y-2">
                {urgentDeals.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    onClick={() => navigate(`/app/deals/${d.id}`)}
                    className="p-3.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--border-strong)] flex items-center justify-between gap-3 text-[13px] cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)] mr-2.5">
                        {d.brand_name}
                      </span>
                      <span className="text-[var(--text-secondary)] font-medium tabular-nums">
                        {formatCurrency(d.deal_amount)}
                      </span>
                      {d.deliverables && (
                        <span className="text-[var(--text-muted)] text-[12px] block sm:inline sm:ml-2.5 truncate">
                          {d.deliverables}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {d.payment_status === 'overdue' || (d.payment_status === 'pending' && d.payment_due_date && d.payment_due_date < todayStr) ? (
                        <span className="dg-badge dg-badge-danger">Payment overdue</span>
                      ) : d.follow_up_date && d.follow_up_date <= todayStr ? (
                        <span className="dg-badge dg-badge-accent">Follow-up due</span>
                      ) : (
                        <span className="dg-badge dg-badge-warning">Usage expiring soon</span>
                      )}
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Tracked Deals Table */}
          <div className="dg-card overflow-hidden">
            <div className="px-5 py-4 sm:px-6 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
                  Deals pipeline
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                  Showing {deals.length} tracked brand deal{deals.length === 1 ? '' : 's'}
                </p>
              </div>

              <Link
                to="/app/deals"
                className="text-[13px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] flex items-center gap-1 group"
              >
                <span>View all deals</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="divide-y divide-[var(--border)]">
              {deals.slice(0, 5).map((deal) => {
                const effective = computeEffectiveDealStage(deal, todayStr);
                return (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="px-5 py-4 sm:px-6 hover:bg-[var(--bg-surface-raised)]/60 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-[14px] text-[var(--text-primary)]">
                          {deal.brand_name}
                        </span>
                        <span className="text-[14px] font-medium text-[var(--text-secondary)] tabular-nums">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                        <span className={getStageBadgeClass(effective.tone)}>
                          {effective.label}
                        </span>
                      </div>

                      <div className="text-[12px] text-[var(--text-muted)] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {deal.deliverables && <span>{deal.deliverables}</span>}
                        {deal.payment_due_date && (
                          <span className="tabular-nums">
                            Due <span className="text-[var(--text-secondary)] font-medium">{deal.payment_due_date}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span
                        className={`dg-badge capitalize ${
                          deal.payment_status === 'paid'
                            ? 'dg-badge-success'
                            : deal.payment_status === 'overdue'
                            ? 'dg-badge-danger'
                            : 'dg-badge-neutral'
                        }`}
                      >
                        Payment: {deal.payment_status}
                      </span>

                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Add Deal Modal */}
      <AddDealModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />

      {/* Subscription Upgrade Modal */}
      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
      />
    </div>
  );
};
