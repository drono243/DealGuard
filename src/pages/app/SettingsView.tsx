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
import { PlanCards, PlanCardItem } from '../../components/PlanCards';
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
    <div className="space-y-6 max-w-2xl pb-12">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
          Account settings
        </h1>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1">
          Manage your creator profile, billing preferences, data exports, and account lifecycle.
        </p>
      </div>

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-[13px] flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Subscription & Plan Card */}
      <div className="dg-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)]">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Subscription &amp; Plan</h2>
              <p className="text-[12px] text-[var(--text-muted)]">DealGuard Pro billing, trial terms, and instant cancellation</p>
            </div>
          </div>

          <div>
            {subscription?.cancelAtPeriodEnd && (
              <span className="dg-badge dg-badge-warning">
                <Clock className="w-3.5 h-3.5" />
                <span>Cancellation Scheduled</span>
              </span>
            )}
            {!subscription?.cancelAtPeriodEnd && isTrialActive && (
              <span className="dg-badge dg-badge-warning tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {trialDaysRemaining !== null
                    ? `Trial ends in ${trialDaysRemaining} day${trialDaysRemaining === 1 ? '' : 's'}`
                    : '7-Day Free Trial'}
                </span>
              </span>
            )}
            {!subscription?.cancelAtPeriodEnd && isPaidActive && (
              <span className="dg-badge dg-badge-success">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Active Pro</span>
              </span>
            )}
            {isPastDue && (
              <span className="dg-badge dg-badge-danger">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Payment Attention</span>
              </span>
            )}
            {isCancelled && !subscription?.isPremium && (
              <span className="dg-badge dg-badge-neutral">
                <span>Cancelled</span>
              </span>
            )}
            {!isTrialActive && !isPaidActive && !isPastDue && !isCancelled && !subscription?.cancelAtPeriodEnd && (
              <span className="dg-badge dg-badge-neutral">
                <span>No Active Plan</span>
              </span>
            )}
          </div>
        </div>

        {subSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-[13px] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{subSuccessMsg}</span>
          </div>
        )}

        {subActionError && (
          <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{subActionError}</span>
          </div>
        )}

        {/* Plan Overview via shared PlanCards */}
        {(() => {
          const settingsFeatures = [
            'Payment visibility & follow-up drafts',
            'Content usage rights expiry tracking',
            'Contract clause comparison & deal import',
            'CSV & JSON data portability anytime',
          ];

          const isCardlessTrial = isTrialActive && !subscription?.subscriptionId;

          const settingsPlanPrimaryAction =
            !isTrialActive && !isPaidActive && !subscription?.cancelAtPeriodEnd
              ? !subscription?.hasUsedTrial
                ? {
                    id: 'start-trial-settings-btn',
                    label: 'Start 7-Day Free Trial',
                    loading: subProcessing,
                    loadingLabel: 'Activating trial...',
                    disabled: subProcessing || subLoading,
                    onClick: handleStartTrial,
                    icon: <ArrowRight className="w-4 h-4" />,
                  }
                : {
                    id: 'upgrade-sub-settings-btn',
                    label: 'Upgrade to Pro',
                    onClick: () => setIsUpgradeModalOpen(true),
                    icon: <ArrowRight className="w-4 h-4" />,
                  }
              : isTrialActive && !subscription?.cancelAtPeriodEnd
              ? {
                  id: 'upgrade-trial-btn',
                  label: 'Upgrade to Pro',
                  onClick: () => setIsUpgradeModalOpen(true),
                  icon: <ArrowRight className="w-4 h-4" />,
                }
              : undefined;

          const settingsPlanSecondaryAction =
            (isTrialActive || isPaidActive) && !subscription?.cancelAtPeriodEnd
              ? {
                  id: 'cancel-sub-btn',
                  label: isTrialActive ? 'Cancel trial' : 'Cancel subscription',
                  onClick: () => setShowCancelModal(true),
                  disabled: subProcessing || subLoading,
                  danger: true,
                }
              : undefined;

          const settingsMetaContent = (
            <div className="space-y-2">
              {isTrialActive && subscription?.trialEnd && !subscription?.cancelAtPeriodEnd && (
                <p className="text-[12px] text-[var(--warning-text)] font-medium flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {subscription?.subscriptionId
                      ? `Trial period ends: ${formatDate(subscription.trialEnd)}`
                      : `Free trial ends on ${formatDate(subscription.trialEnd)} (zero auto-charge)`}
                  </span>
                </p>
              )}

              {isPaidActive && subscription?.currentPeriodEnd && !subscription?.cancelAtPeriodEnd && (
                <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  Next renewal date: {formatDate(subscription.currentPeriodEnd)}
                </p>
              )}

              {subscription?.cancelAtPeriodEnd && (
                <div className="p-3 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)] flex items-start gap-2 tabular-nums">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Your DealGuard Pro features stay active until{' '}
                    {formatDate(subscription.currentPeriodEnd || subscription.trialEnd)}. Renewal is disabled; afterward your deal records remain exportable below.
                  </span>
                </div>
              )}
            </div>
          );

          const settingsPlan: PlanCardItem = {
            id: 'current-plan',
            name: subscription?.planName || 'DealGuard Pro',
            badge: subscription?.cancelAtPeriodEnd ? 'Cancellation scheduled' : undefined,
            badgeTone: 'neutral',
            price: isCardlessTrial ? '₹0' : isYearlyPlan ? '₹3,599' : '₹399',
            periodSuffix: isCardlessTrial
              ? 'trial · Pro ₹399/mo or ₹3,599/yr'
              : isYearlyPlan
              ? '/ year'
              : '/ month',
            description:
              'Cardless 7-day trial with ₹0 charged and zero automatic renewal. Choose Monthly (₹399/mo) or Annual (₹3,599/yr) only when ready to upgrade.',
            features: settingsFeatures,
            primaryAction: settingsPlanPrimaryAction,
            secondaryAction: settingsPlanSecondaryAction,
            metaContent: settingsMetaContent,
          };

          return <PlanCards plans={[settingsPlan]} layout="single-full" />;
        })()}

        {/* Post-cancellation & timing clarity */}
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)]/60 border border-[var(--border)] text-[12px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-[var(--text-primary)] font-semibold">Instant vs. Email Cancellation:</strong> Using the cancel button above stops future Razorpay renewals immediately. Email cancellation requests sent to support can take up to 24 business hours to process, so send email requests at least 24–48 hours before renewal.
          </p>
          <p>
            <strong className="text-[var(--text-primary)] font-semibold">Post-Cancellation Data Access:</strong> You retain full workspace access until your paid or trial end date. After access ends, no deals are deleted—you can continue exporting your records as CSV or JSON anytime from this page or the renewal screen.
          </p>
        </div>
      </div>

      {/* Data Export Card */}
      <div className="dg-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Export your deal records</h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1 tabular-nums">
              Download all {deals.length} tracked brand deal{deals.length === 1 ? '' : 's'}, payment dates, usage licenses, and activity logs.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="export-csv-btn"
              type="button"
              onClick={handleExportCsv}
              className="dg-btn dg-btn-sm dg-btn-secondary"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              id="export-json-btn"
              type="button"
              onClick={handleExportJson}
              className="dg-btn dg-btn-sm dg-btn-secondary"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Profile Card */}
      <div className="dg-card p-6 space-y-6">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="dg-label mb-1.5">
              Creator / Business Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                className="dg-input pr-10 font-medium"
              />
              <User className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="dg-label mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="dg-input pr-10"
              />
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <p className="dg-helper mt-1.5">
              Your email is linked to your authentication account.
            </p>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="dg-btn dg-btn-primary"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Update name'}</span>
            </button>
          </div>
        </form>

        {/* Sign Out Card */}
        <div className="pt-6 border-t border-[var(--border)] flex items-center justify-between gap-4">
          <div>
            <span className="text-[14px] font-medium text-[var(--text-primary)] block">
              Sign out of DealGuard
            </span>
            <span className="text-[12px] text-[var(--text-muted)] block">
              Clear your session from this browser.
            </span>
          </div>

          <button
            onClick={handleLogout}
            className="dg-btn dg-btn-sm dg-btn-secondary shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Danger Zone: Self-Service Account Deletion */}
      <div className="dg-card border-[var(--danger-border)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--danger-text)]">Danger zone — Delete account permanently</h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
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
            className="dg-btn dg-btn-sm shrink-0 bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)] hover:opacity-90"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
        >
          <div className="dg-modal-panel w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-4">
            <div className="flex items-center gap-2 text-[var(--danger-text)]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 id="cancel-modal-title" className="text-[18px] font-semibold text-[var(--text-primary)]">Cancel subscription?</h3>
            </div>

            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed tabular-nums">
              Your DealGuard access will remain active until the end of your current {isTrialActive ? 'trial' : 'billing'} period ({formatDate(subscription?.currentPeriodEnd || subscription?.trialEnd)}). Renewal stops immediately and your deal records remain exportable afterward.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="dg-btn dg-btn-secondary"
              >
                Keep Subscription
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={subProcessing}
                className="dg-btn bg-[var(--danger-text)] text-white hover:opacity-90"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
        >
          <form
            onSubmit={handleConfirmDeleteAccount}
            className="dg-modal-panel w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--danger-border)] space-y-4"
          >
            <div className="flex items-center gap-2 text-[var(--danger-text)]">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 id="delete-account-modal-title" className="text-[18px] font-semibold text-[var(--text-primary)]">
                Permanently delete account?
              </h3>
            </div>

            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed tabular-nums">
              This will permanently remove your DealGuard profile, all {deals.length} deal record{deals.length === 1 ? '' : 's'}, and cancel any active Razorpay subscription immediately. Export a CSV or JSON backup first if you want to keep your records.
            </p>

            <div>
              <label className="dg-label mb-1.5">
                Type <span className="font-semibold text-[var(--danger-text)]">DELETE</span> to confirm
              </label>
              <input
                id="confirm-delete-account-input"
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder="DELETE"
                className="dg-input"
              />
            </div>

            {deleteError && (
              <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[12px]">
                {deleteError}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deletingAccount}
                className="dg-btn dg-btn-secondary"
              >
                Keep Account
              </button>
              <button
                id="confirm-delete-account-btn"
                type="submit"
                disabled={deletingAccount || deleteConfirmInput.trim() !== 'DELETE'}
                className="dg-btn bg-[var(--danger-text)] text-white hover:opacity-90"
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
