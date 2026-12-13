import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  AlertTriangle,
  Shield,
  Clock,
  Plus,
  ArrowRight,
  ChevronRight,
  Sparkles,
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
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {getGreeting()}, {name}.
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Here is your deal visibility, invoice timelines, and upcoming follow-ups.
          </p>
        </div>

        <button
          id="overview-add-deal-btn"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs sm:text-sm transition-all shadow-sm active:scale-[0.98] shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Deal</span>
        </button>
      </div>

      {/* 7-Day Free Trial Indicator */}
      {subscription?.status === 'TRIALING' && (
        <div className="p-4 sm:p-4.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white text-sm">
                  {trialRemainingLabel || `${trialDaysRemaining ?? 7} days left in your cardless trial`}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              </div>
              <p className="text-zinc-300 text-[11px] mt-0.5">
                ₹0 charged & no automatic billing during trial. Upgrade anytime to Monthly (₹399) or Yearly (₹3,599).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
            <button
              onClick={() => setIsUpgradeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm active:scale-95"
            >
              <span>Choose a Plan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Guided Onboarding Checklist */}
      {showOnboardingCard && (
        <div className="rounded-xl bg-[#0d0f14] border border-white/[0.09] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-white">
                  Getting Started Checklist
                </h2>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                  {completedStepsCount} / {onboardingSteps.length} complete
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Follow these four steps to set up clear payment and usage tracking for your deals.
              </p>
            </div>

            <button
              type="button"
              onClick={handleDismissOnboarding}
              className="text-xs text-zinc-500 hover:text-zinc-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
              title="Dismiss setup guide"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hide guide</span>
            </button>
          </div>

          <div className="w-full h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${Math.round((completedStepsCount / onboardingSteps.length) * 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {onboardingSteps.map((step) => (
              <div
                key={step.id}
                className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                  step.done
                    ? 'bg-emerald-500/[0.04] border-emerald-500/20'
                    : 'bg-zinc-900/50 border-white/[0.06]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    {step.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`text-xs font-semibold leading-snug ${
                        step.done ? 'text-zinc-300 line-through decoration-emerald-500/50' : 'text-zinc-100'
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed pl-6">
                    {step.description}
                  </p>
                </div>

                {!step.done && (
                  <div className="pl-6">
                    <button
                      type="button"
                      onClick={step.onClick}
                      className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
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
          className="p-4 sm:p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer transition-all space-y-2 group"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400 font-mono">
            <span className="uppercase tracking-wider">Outstanding</span>
            <CreditCard className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 transition-colors" />
          </div>
          <div className="text-xl sm:text-2xl font-semibold text-white font-mono">
            {formatCurrency(metrics.outstandingAmount)}
          </div>
          <div className="text-[11px] text-zinc-400">
            Unpaid brand invoices tracked
          </div>
        </div>

        <div
          onClick={() => navigate('/app/payments')}
          className="p-4 sm:p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer transition-all space-y-2 group"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="uppercase tracking-wider text-zinc-400">Overdue</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                metrics.overdueCount > 0 ? 'text-rose-400' : 'text-zinc-500'
              }`}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-semibold font-mono ${
              metrics.overdueCount > 0 ? 'text-rose-400' : 'text-zinc-200'
            }`}
          >
            {metrics.overdueCount}
          </div>
          <div className="text-[11px] text-zinc-400">
            {metrics.overdueCount > 0
              ? `${formatCurrency(metrics.overdueAmount)} needs follow-up`
              : 'All tracked invoices on schedule'}
          </div>
        </div>

        <div
          onClick={() => navigate('/app/usage-rights')}
          className="p-4 sm:p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer transition-all space-y-2 group"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="uppercase tracking-wider text-zinc-400">Usage Expiring</span>
            <Shield
              className={`w-4 h-4 ${
                metrics.usageExpiringCount > 0 ? 'text-amber-400' : 'text-zinc-500'
              }`}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-semibold font-mono ${
              metrics.usageExpiringCount > 0 ? 'text-amber-400' : 'text-zinc-200'
            }`}
          >
            {metrics.usageExpiringCount}
          </div>
          <div className="text-[11px] text-zinc-400">
            Ending in next 30 days
          </div>
        </div>

        <div
          onClick={() => navigate('/app/follow-ups')}
          className="p-4 sm:p-5 rounded-xl bg-[#0d0f14] border border-white/[0.08] hover:border-white/[0.16] cursor-pointer transition-all space-y-2 group"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="uppercase tracking-wider text-zinc-400">Follow-ups</span>
            <Clock
              className={`w-4 h-4 ${
                metrics.followUpsCount > 0 ? 'text-blue-400' : 'text-zinc-500'
              }`}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-semibold font-mono ${
              metrics.followUpsCount > 0 ? 'text-blue-400' : 'text-zinc-200'
            }`}
          >
            {metrics.followUpsCount}
          </div>
          <div className="text-[11px] text-zinc-400">
            Drafts & check-ins due today
          </div>
        </div>
      </div>

      {/* Main content conditional: Empty state vs Real deals list */}
      {loading ? (
        <div className="p-12 text-center rounded-xl bg-[#0d0f14] border border-white/[0.06] space-y-3">
          <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-zinc-400 font-mono">Loading deal workspace...</p>
        </div>
      ) : deals.length === 0 ? (
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4 max-w-xl mx-auto shadow-xl">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <CreditCard className="w-5 h-5" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg sm:text-xl font-semibold text-white">
              Your deal tracker is empty.
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-sm mx-auto">
              Add your first brand deal manually or import fields from a contract PDF to start tracking deadlines and usage rights.
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs sm:text-sm transition-all shadow active:scale-[0.98]"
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
            <div className="rounded-xl bg-[#0e1118] border border-amber-500/20 p-4 sm:p-5 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  <h3 className="text-xs sm:text-sm font-semibold text-zinc-100">
                    {urgentDeals.length} deal{urgentDeals.length > 1 ? 's' : ''} require attention
                  </h3>
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-medium">
                  Priority
                </span>
              </div>

              <div className="space-y-2">
                {urgentDeals.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    onClick={() => navigate(`/app/deals/${d.id}`)}
                    className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.05] hover:border-white/[0.12] flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors"
                  >
                    <div>
                      <span className="font-semibold text-zinc-100 mr-2">
                        {d.brand_name}
                      </span>
                      <span className="text-zinc-400 font-mono">
                        {formatCurrency(d.deal_amount)}
                      </span>
                      {d.deliverables && (
                        <span className="text-zinc-500 text-[11px] block sm:inline sm:ml-2">
                          • {d.deliverables}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {d.payment_status === 'overdue' || (d.payment_status === 'pending' && d.payment_due_date && d.payment_due_date < todayStr) ? (
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-300 font-mono text-[10px] border border-rose-500/20">
                          Payment Overdue
                        </span>
                      ) : d.follow_up_date && d.follow_up_date <= todayStr ? (
                        <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 font-mono text-[10px] border border-blue-500/20">
                          Follow Up Due
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 font-mono text-[10px] border border-amber-500/20">
                          Usage Expiring Soon
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Tracked Deals Table */}
          <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] overflow-hidden shadow-xl">
            <div className="p-4 sm:p-5 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-white">
                  Deals Pipeline
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Showing {deals.length} tracked brand deal{deals.length === 1 ? '' : 's'}
                </p>
              </div>

              <Link
                to="/app/deals"
                className="text-xs font-mono text-zinc-300 hover:text-white flex items-center gap-1 group"
              >
                <span>View all deals</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {deals.slice(0, 5).map((deal) => {
                const effective = computeEffectiveDealStage(deal, todayStr);
                return (
                  <div
                    key={deal.id}
                    onClick={() => navigate(`/app/deals/${deal.id}`)}
                    className="p-4 hover:bg-zinc-900/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-zinc-100">
                          {deal.brand_name}
                        </span>
                        <span className="font-mono text-zinc-300">
                          {formatCurrency(deal.deal_amount)}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${getStageBadgeClass(
                            effective.tone
                          )}`}
                        >
                          {effective.label}
                        </span>
                      </div>

                      <div className="text-[11px] text-zinc-400 mt-1 flex flex-wrap items-center gap-3">
                        {deal.deliverables && <span>{deal.deliverables}</span>}
                        {deal.payment_due_date && (
                          <span>• Due: <span className="font-mono text-zinc-300">{deal.payment_due_date}</span></span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded capitalize ${
                          deal.payment_status === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                            : deal.payment_status === 'overdue'
                            ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        Payment: {deal.payment_status}
                      </span>

                      <ChevronRight className="w-4 h-4 text-zinc-500" />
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
