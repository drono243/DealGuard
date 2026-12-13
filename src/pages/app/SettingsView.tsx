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
  Download,
  FileJson,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { UpgradeModal } from '../../components/UpgradeModal';
import {
  exportDealsAsCsv,
  exportDealsAsJson,
  triggerFileDownload,
} from '../../lib/dealLifecycle';

export const SettingsView: React.FC = () => {
  const { user, session, profile, updateFullName, signOut } = useAuth();
  const {
    subscription,
    loading: subLoading,
    trialDaysRemaining,
    startCardlessTrial,
    cancelUserSubscription,
  } = useSubscription();
  const { deals } = useDeals();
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

  // Account Deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showCancelModal) setShowCancelModal(false);
        if (showDeleteModal && !deletingAccount) setShowDeleteModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCancelModal, showDeleteModal, deletingAccount]);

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
      setSubSuccessMsg('Your cardless 7-day free trial is active with zero automatic billing.');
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
      setSubSuccessMsg(
        'Cancellation confirmed immediately. Your access remains active until the end of your current period, and you can export your deals anytime.'
      );
      setTimeout(() => setSubSuccessMsg(null), 7000);
    }
  };

  const handleExportCsv = () => {
    const csv = exportDealsAsCsv(deals);
    const dateStamp = new Date().toISOString().split('T')[0];
    triggerFileDownload(`dealguard-deals-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
    setSuccessMessage(`Exported ${deals.length} deal record${deals.length === 1 ? '' : 's'} to CSV.`);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const handleExportJson = () => {
    const json = exportDealsAsJson(deals);
    const dateStamp = new Date().toISOString().split('T')[0];
    triggerFileDownload(`dealguard-deals-${dateStamp}.json`, json, 'application/json');
    setSuccessMessage(`Exported ${deals.length} deal record${deals.length === 1 ? '' : 's'} to JSON.`);
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (deleteConfirmInput.trim() !== 'DELETE') {
      setDeleteError('Please type DELETE in all caps to confirm permanent account deletion.');
      return;
    }

    setDeletingAccount(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers,
        body: JSON.stringify({ confirmation: 'DELETE' }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(payload.error || 'Could not delete your account right now. Please try again.');
        setDeletingAccount(false);
        return;
      }

      if (user) {
        try {
          localStorage.removeItem(`dealguard_deals_${user.id}`);
          localStorage.removeItem(`dealguard_sub_${user.id}`);
          localStorage.removeItem(`dealguard_onboarding_${user.id}`);
        } catch {}
      }

      await signOut();
      navigate('/');
    } catch (err: any) {
      setDeleteError(err?.message || 'Network error while deleting account. Please try again.');
      setDeletingAccount(false);
    }
  };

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
  const isYearlyPlan = (subscription?.amount || 399) >= 3000;

  return (
    <div className="space-y-6 max-w-2xl animate-in fade-in duration-200">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Account Settings
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1">
          Manage your creator profile, billing preferences, data exports, and account lifecycle.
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
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-white/[0.08] flex items-center justify-center text-zinc-200">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Subscription &amp; Plan</h2>
              <p className="text-xs text-zinc-400">DealGuard Pro billing, trial terms, and instant cancellation</p>
            </div>
          </div>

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
                <span>No Active Plan</span>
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
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base font-semibold text-white">
                {subscription?.planName || 'DealGuard Pro'}
              </span>
              <span className="text-xs font-mono text-zinc-400">
                {isTrialActive && !subscription?.subscriptionId
                  ? '₹0 trial • Pro ₹399/mo or ₹3,599/yr'
                  : isYearlyPlan
                  ? '₹3,599 / year'
                  : '₹399 / month'}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Cardless 7-day trial with ₹0 charged and zero automatic renewal. Choose Monthly (₹399/mo) or Annual (₹3,599/yr) only when ready to upgrade.
            </p>

            {isTrialActive && subscription?.trialEnd && !subscription?.cancelAtPeriodEnd && (
              <p className="text-xs text-amber-300/90 font-mono mt-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {subscription?.subscriptionId
                    ? `Trial period ends: ${formatDate(subscription.trialEnd)}`
                    : `Free trial ends on ${formatDate(subscription.trialEnd)} (zero auto-charge)`}
                </span>
              </p>
            )}

            {isPaidActive && subscription?.currentPeriodEnd && !subscription?.cancelAtPeriodEnd && (
              <p className="text-xs text-zinc-400 font-mono mt-2">
                Next renewal date: {formatDate(subscription.currentPeriodEnd)}
              </p>
            )}

            {subscription?.cancelAtPeriodEnd && (
              <div className="mt-2.5 p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Your DealGuard Pro features stay active until{' '}
                  {formatDate(subscription.currentPeriodEnd || subscription.trialEnd)}. Renewal is disabled; afterward your deal records remain exportable below.
                </span>
              </div>
            )}
          </div>

          <div className="shrink-0 flex items-center gap-3 flex-wrap">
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

        {/* Post-cancellation & timing clarity */}
        <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-white/[0.06] text-[11px] text-zinc-400 space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-zinc-200">Instant vs. Email Cancellation:</strong> Using the cancel button above stops future Razorpay renewals immediately. Email cancellation requests sent to support can take up to 24 business hours to process, so send email requests at least 24–48 hours before renewal.
          </p>
          <p>
            <strong className="text-zinc-200">Post-Cancellation Data Access:</strong> You retain full workspace access until your paid or trial end date. After access ends, no deals are deleted—you can continue exporting your records as CSV or JSON anytime from this page or the renewal screen.
          </p>
        </div>

        {/* Feature inclusions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-400 pt-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Payment visibility &amp; follow-up drafts</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Content usage rights expiry tracking</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Contract clause comparison &amp; deal import</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>CSV &amp; JSON data portability anytime</span>
          </div>
        </div>
      </div>

      {/* Data Export Card */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Export Your Deal Records</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Download all {deals.length} tracked brand deal{deals.length === 1 ? '' : 's'}, payment dates, usage licenses, and activity logs.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="export-csv-btn"
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              id="export-json-btn"
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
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
              Your email is linked to your authentication account.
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
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Danger Zone: Self-Service Account Deletion */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-rose-500/20 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-rose-300">Danger Zone • Delete Account Permanently</h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Immediately cancel any active recurring subscription, permanently delete all deals, profile data, and your login account. Export your data first—this cannot be undone.
            </p>
          </div>
          <button
            id="open-delete-account-btn"
            type="button"
            onClick={() => {
              setDeleteConfirmInput('');
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Account</span>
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
              Your DealGuard access will remain active until the end of your current {isTrialActive ? 'trial' : 'billing'} period ({formatDate(subscription?.currentPeriodEnd || subscription?.trialEnd)}). Renewal stops immediately and your deal records remain exportable afterward.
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
                {subProcessing ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Account Deletion Modal */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmDeleteAccount}
            className="w-full max-w-md p-6 rounded-2xl bg-[#0e1017] border border-rose-500/25 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-rose-400">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 id="delete-account-modal-title" className="text-base font-semibold text-white">
                Permanently Delete Account?
              </h3>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              This will permanently remove your DealGuard profile, all {deals.length} deal record{deals.length === 1 ? '' : 's'}, and cancel any active Razorpay subscription immediately. Export a CSV or JSON backup first if you want to keep your records.
            </p>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Type <span className="font-mono text-rose-300">DELETE</span> to confirm
              </label>
              <input
                id="confirm-delete-account-input"
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900 border border-white/[0.1] text-sm text-white font-mono placeholder-zinc-500 focus:outline-none focus:border-rose-400"
              />
            </div>

            {deleteError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                {deleteError}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deletingAccount}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800/80 hover:bg-zinc-800 border border-white/[0.06] transition-colors"
              >
                Keep Account
              </button>
              <button
                id="confirm-delete-account-btn"
                type="submit"
                disabled={deletingAccount || deleteConfirmInput.trim() !== 'DELETE'}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 transition-colors disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting Account...' : 'Delete Permanently'}
              </button>
            </div>
          </form>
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
