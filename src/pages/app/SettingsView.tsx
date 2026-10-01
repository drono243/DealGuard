import React, { useState } from 'react';
import {
  User,
  Mail,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Save,
  CreditCard,
  ShieldCheck,
  Clock,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useRouter } from '../../contexts/RouterContext';
import { UpgradeModal } from '../../components/UpgradeModal';

export const SettingsView: React.FC = () => {
  const { user, profile, updateFullName, signOut } = useAuth();
  const {
    subscription,
    loading: subLoading,
    trialDaysRemaining,
    startCardlessTrial,
    cancelUserSubscription,
  } = useSubscription();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState(profile?.full_name || user?.user_metadata?.full_name || '');
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Subscription action state
  const [subProcessing, setSubProcessing] = useState(false);
  const [subActionError, setSubActionError] = useState<string | null>(null);
  const [subSuccessMsg, setSubSuccessMsg] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  // Close modal on Escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCancelModal) {
        setShowCancelModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCancelModal]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Full name cannot be empty.');
      return;
    }

    setSaving(true);
    const { error } = await updateFullName(fullName.trim());
    setSaving(false);

    if (error) {
      setErrorMessage(error);
    } else {
      setSuccessMessage('Profile name updated successfully.');
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleStartTrial = async () => {
    setSubActionError(null);
    setSubSuccessMsg(null);
    setSubProcessing(true);

    const result = await startCardlessTrial();
    setSubProcessing(false);

    if (!result.success) {
      setSubActionError(result.error || 'Failed to start trial.');
    } else {
      setSubSuccessMsg('Your 7-day free trial is active! Premium features are unlocked.');
      setTimeout(() => setSubSuccessMsg(null), 6000);
    }
  };

  const handleConfirmCancel = async () => {
    setShowCancelModal(false);
    setSubActionError(null);
    setSubSuccessMsg(null);
    setSubProcessing(true);

    const result = await cancelUserSubscription();
    setSubProcessing(false);

    if (!result.success) {
      setSubActionError(result.error || 'Failed to cancel subscription.');
    } else {
      setSubSuccessMsg('Subscription cancelled. Your access remains active until the end of the period.');
      setTimeout(() => setSubSuccessMsg(null), 6000);
    }
  };

  // Helper date formatter
  const formatDate = (dateString?: string | null) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  const isTrialActive = subscription?.status === 'TRIALING';
  const isPaidActive = subscription?.status === 'ACTIVE';
  const isPastDue = subscription?.status === 'PAST_DUE';
  const isCancelled = subscription?.status === 'CANCELLED';

  return (
    <div className="space-y-6 max-w-2xl animate-in fade-in duration-200">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Account Settings
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Manage your creator profile and DealGuard credentials.
        </p>
      </div>

      {successMessage && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Subscription & Plan Card */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-white/[0.08] flex items-center justify-center text-zinc-200">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Subscription & Plan</h2>
              <p className="text-xs text-zinc-400">DealGuard Pro billing and recurring mandate</p>
            </div>
          </div>

          {/* Status Badge */}
          <div>
            {subscription?.cancelAtPeriodEnd && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-800 text-amber-300 border border-amber-500/25">
                <Clock className="w-3 h-3" />
                <span>Cancellation Scheduled</span>
              </span>
            )}
            {!subscription?.cancelAtPeriodEnd && isTrialActive && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                <Clock className="w-3 h-3" />
                <span>
                  {trialDaysRemaining !== null
                    ? `Trial ends in ${trialDaysRemaining} day${trialDaysRemaining === 1 ? '' : 's'}`
                    : '7-Day Free Trial'}
                </span>
              </span>
            )}
            {!subscription?.cancelAtPeriodEnd && isPaidActive && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3" />
                <span>Active Pro</span>
              </span>
            )}
            {isPastDue && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
                <AlertCircle className="w-3 h-3" />
                <span>Payment Attention</span>
              </span>
            )}
            {isCancelled && !subscription?.isPremium && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-800 text-zinc-400 border border-white/[0.08]">
                <span>Cancelled</span>
              </span>
            )}
            {!isTrialActive && !isPaidActive && !isPastDue && !isCancelled && !subscription?.cancelAtPeriodEnd && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-800/80 text-zinc-400 border border-white/[0.06]">
                <span>No Subscription</span>
              </span>
            )}
          </div>
        </div>

        {subSuccessMsg && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{subSuccessMsg}</span>
          </div>
        )}

        {subActionError && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{subActionError}</span>
          </div>
        )}

        {/* Plan Overview */}
        <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-white">DealGuard Pro</span>
              <span className="text-xs font-mono text-zinc-400">₹399 / month</span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              7 days free trial. Then ₹399/month automatically billed after trial ends. Cancel anytime.
            </p>

            {isTrialActive && subscription?.trialEnd && !subscription?.cancelAtPeriodEnd && (
              <p className="text-xs text-amber-300/90 font-mono mt-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>First paid billing cycle starts: {formatDate(subscription.trialEnd)}</span>
              </p>
            )}

            {isPaidActive && subscription?.currentPeriodEnd && !subscription?.cancelAtPeriodEnd && (
              <p className="text-xs text-zinc-400 font-mono mt-2">
                Next billing date: {formatDate(subscription.currentPeriodEnd)}
              </p>
            )}

            {subscription?.cancelAtPeriodEnd && (
              <div className="mt-2.5 p-2 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Your DealGuard access remains active until{' '}
                  {formatDate(subscription.currentPeriodEnd || subscription.trialEnd)}. Your subscription will not renew after that.
                </span>
              </div>
            )}
          </div>

          <div className="shrink-0 flex items-center gap-3">
            {!isTrialActive && !isPaidActive && !subscription?.cancelAtPeriodEnd && (
              <>
                {!subscription?.hasUsedTrial ? (
                  <button
                    id="start-trial-settings-btn"
                    onClick={handleStartTrial}
                    disabled={subProcessing || subLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <span>{subProcessing ? 'Activating trial...' : 'Start 7-Day Free Trial'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    id="upgrade-sub-settings-btn"
                    onClick={() => setIsUpgradeModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm"
                  >
                    <span>Upgrade to Pro</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}

            {isTrialActive && !subscription?.cancelAtPeriodEnd && (
              <button
                id="upgrade-trial-btn"
                onClick={() => setIsUpgradeModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm"
              >
                <span>Upgrade to Pro</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {(isTrialActive || isPaidActive) && !subscription?.cancelAtPeriodEnd && (
              <button
                id="cancel-sub-btn"
                onClick={() => setShowCancelModal(true)}
                disabled={subProcessing || subLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/20 transition-colors disabled:opacity-50"
              >
                <span>{isTrialActive ? 'Cancel trial' : 'Cancel subscription'}</span>
              </button>
            )}

            {subscription?.cancelAtPeriodEnd && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 bg-zinc-800/60 border border-white/[0.08]">
                <span>Cancellation scheduled</span>
              </span>
            )}
          </div>
        </div>

        {/* Feature inclusions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-400 pt-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Overdue payment alerts & tracking</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Content usage rights expiry monitoring</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Brand deal follow-up reminders</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Full cloud database sync</span>
          </div>
        </div>
      </div>

      {/* Profile Card */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-6">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Creator / Business Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 font-medium"
              />
              <User className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/40 border border-white/[0.06] text-sm text-zinc-400 cursor-not-allowed font-mono"
              />
              <Mail className="w-4 h-4 text-zinc-600 absolute right-3 top-3 pointer-events-none" />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Your email is linked to your Supabase authentication account.
            </p>
          </div>

          <div className="pt-3 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs transition-all shadow active:scale-[0.98] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Update name'}</span>
            </button>
          </div>
        </form>

        {/* Sign Out Card */}
        <div className="pt-6 border-t border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-xs sm:text-sm font-medium text-zinc-200 block">
              Sign out of DealGuard
            </span>
            <span className="text-[11px] text-zinc-500 block">
              Clear your session from this browser.
            </span>
          </div>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#0e1017] border border-white/[0.1] shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 id="cancel-modal-title" className="text-base font-semibold text-white">Cancel Subscription?</h3>
            </div>

            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Your DealGuard access will remain active until the end of your current {isTrialActive ? 'trial' : 'billing'} period ({formatDate(subscription?.currentPeriodEnd || subscription?.trialEnd)}). After that, your subscription will not renew and you will not be charged.
            </p>

            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 border border-white/[0.06] transition-colors"
              >
                Keep Subscription
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={subProcessing}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-rose-200 bg-rose-600 hover:bg-rose-500 transition-colors disabled:opacity-50"
              >
                {subProcessing ? 'Cancelling...' : 'Cancel Subscription'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subscription Upgrade Modal */}
      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
      />
    </div>
  );
};

