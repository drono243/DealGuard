import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  LogOut,
  Mail,
  CheckCircle2,
  RefreshCw,
  Download,
} from 'lucide-react';
import { useAuth, getAndClearPostAuthRedirect } from '../contexts/AuthContext';
import { useSubscription, TrialActivationPhase } from '../contexts/SubscriptionContext';
import { useDeals } from '../contexts/DealsContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { PlanCards, PlanCardItem } from '../components/PlanCards';
import { exportDealsAsCsv, exportDealsAsJson, triggerFileDownload } from '../lib/dealLifecycle';

export const ActivatePage: React.FC = () => {
  const {
    user,
    signOut,
    isEmailVerified,
    resendVerificationEmail,
    refreshUser,
  } = useAuth();
  const {
    subscription,
    loading: subLoading,
    isPremium,
    startCardlessTrial,
    upgradeSubscription,
  } = useSubscription();
  const { deals } = useDeals();
  const { navigate } = useRouter();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(() => {
    try {
      return localStorage.getItem('dealguard_preferred_cycle') === 'yearly' ? 'yearly' : 'monthly';
    } catch {
      return 'monthly';
    }
  });
  const [processing, setProcessing] = useState(false);
  const [phase, setPhase] = useState<TrialActivationPhase>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Email resend states
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [expiredLinkNotice, setExpiredLinkNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const urlText = (window.location.hash || '') + (window.location.search || '');
      if (
        urlText.toLowerCase().includes('expired') ||
        urlText.toLowerCase().includes('otp_expired') ||
        urlText.toLowerCase().includes('invalid_token')
      ) {
        setExpiredLinkNotice(
          'Your email verification link has expired or has already been used. Please request a fresh verification link below.'
        );
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isPremium && !subLoading) {
      navigate(getAndClearPostAuthRedirect());
    }
  }, [isPremium, subLoading, navigate]);

  const handleResendVerification = async () => {
    setResendError(null);
    setResendSuccess(false);
    setResendingEmail(true);

    try {
      const res = await resendVerificationEmail();
      if (res.error) {
        setResendError(res.error);
      } else {
        setResendSuccess(true);
      }
    } catch (err: any) {
      setResendError(err.message || 'Failed to resend verification email.');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    setCheckingStatus(true);
    try {
      await refreshUser();
    } finally {
      setCheckingStatus(false);
    }
  };

  const hasUsedTrial = Boolean(
    subscription?.hasUsedTrial ||
    subscription?.status === 'EXPIRED' ||
    subscription?.status === 'PAST_DUE'
  );

  const handleStartCardlessTrial = async () => {
    setErrorMessage(null);

    if (!user) {
      navigate('/signup');
      return;
    }

    if (!isEmailVerified) {
      setErrorMessage(
        'Please check your email to verify your account before starting your trial.'
      );
      return;
    }

    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await startCardlessTrial();
      if (result.success) {
        setPhase('confirmed');
        setTimeout(() => {
          navigate('/app');
        }, 400);
      } else {
        setErrorMessage(result.error || 'Failed to activate free trial.');
        setPhase('idle');
        setProcessing(false);
      }
    } catch (err: any) {
      console.error('Cardless trial activation error:', err);
      setErrorMessage(err.message || 'Trial activation failed.');
      setPhase('idle');
      setProcessing(false);
    }
  };

  const handleUpgradeSubscription = async (targetCycle?: 'monthly' | 'yearly') => {
    const chosenCycle = targetCycle ?? billingCycle;
    setBillingCycle(chosenCycle);
    setErrorMessage(null);

    if (!user) {
      navigate('/signup');
      return;
    }

    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await upgradeSubscription(chosenCycle, (newPhase) => {
        setPhase(newPhase);
      });

      if (result.success) {
        setPhase('confirmed');
        setTimeout(() => {
          navigate(getAndClearPostAuthRedirect());
        }, 400);
      } else {
        const rawErr = (result.error || '').trim();
        const lowerErr = rawErr.toLowerCase();
        let cleanErr = "We couldn't complete your subscription. Please try again.";
        if (lowerErr.includes('cancelled') || lowerErr.includes('closed') || lowerErr.includes('dismissed')) {
          cleanErr = 'Payment was cancelled. You have not been charged.';
        } else if (
          lowerErr.includes('unable to load payment checkout') ||
          lowerErr.includes('failed to fetch') ||
          lowerErr.includes('networkerror') ||
          lowerErr.includes('timed out')
        ) {
          cleanErr = 'Unable to load payment checkout. Please check your connection and try again.';
        } else if (
          rawErr &&
          rawErr.length <= 240 &&
          !/SyntaxError|TypeError|ReferenceError|undefined is not/i.test(rawErr)
        ) {
          cleanErr = rawErr;
        }
        setErrorMessage(cleanErr);
        setPhase('idle');
        setProcessing(false);
      }
    } catch (err: any) {
      console.error('Paid upgrade error:', err);
      const rawMsg = (err?.message || '').trim();
      const lowerMsg = rawMsg.toLowerCase();
      let cleanMsg = "We couldn't complete your subscription. Please try again.";
      if (lowerMsg.includes('cancelled') || lowerMsg.includes('closed') || lowerMsg.includes('dismissed')) {
        cleanMsg = 'Payment was cancelled. You have not been charged.';
      } else if (
        rawMsg &&
        rawMsg.length <= 240 &&
        !/SyntaxError|TypeError|ReferenceError|undefined is not/i.test(rawMsg)
      ) {
        cleanMsg = rawMsg;
      }
      setErrorMessage(cleanMsg);
      setPhase('idle');
      setProcessing(false);
    } finally {
      setTimeout(() => {
        setPhase((currentPhase) => {
          if (currentPhase !== 'confirmed') {
            setProcessing(false);
            return 'idle';
          }
          return currentPhase;
        });
      }, 500);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const trialFeatures = [
    '7-day free trial with full platform access',
    'No credit card or payment details required',
    'Automated overdue payment follow-up reminders',
    'Brand deal pipeline & deliverable status tracking',
    'Content usage rights expiry monitoring',
    'AI Contract Terms & Content Analyzers',
    'Zero auto-charge — upgrade only if you choose to continue',
  ];

  const getPaidFeatures = (cycle: 'monthly' | 'yearly') => [
    'Full unlimited access to DealGuard Pro',
    cycle === 'monthly'
      ? '₹399/month recurring creator plan'
      : '₹3,599/year annual creator plan (Save 25%)',
    'Automated overdue payment follow-up reminders',
    'Content usage rights expiry monitoring',
    'AI Contract Terms & Content Analyzers',
    'Priority creator support & GST invoices',
    'Cancel anytime with one click',
  ];

  const rawStatus = subscription?.status || 'NO_SUBSCRIPTION';
  const isTrialActive = rawStatus === 'TRIALING';
  const isSubActive = rawStatus === 'ACTIVE';

  const upgradePhaseLabel =
    phase === 'initiating'
      ? 'Opening Razorpay Checkout...'
      : phase === 'checkout'
      ? 'Processing Payment...'
      : phase === 'verifying'
      ? 'Verifying Payment Signature...'
      : phase === 'confirming'
      ? 'Activating Subscription...'
      : phase === 'confirmed'
      ? 'Subscription Confirmed! Opening DealGuard...'
      : 'Opening Razorpay Checkout...';

  const trialPlan: PlanCardItem[] = [
    {
      id: 'trial',
      name: 'DealGuard Pro',
      badge: 'No credit card required',
      badgeTone: 'success',
      price: '₹0',
      periodSuffix: 'for 7 days',
      description: '7-day unlimited trial · All features included · Then ₹399/mo or ₹3,599/yr only if you upgrade',
      features: trialFeatures,
      highlighted: true,
      primaryAction: {
        id: 'activate-start-trial-btn',
        label: 'Start 7-day free trial',
        onClick: handleStartCardlessTrial,
        disabled: processing || Boolean(user && !isEmailVerified),
        loading: processing,
        loadingLabel:
          phase === 'confirmed'
            ? 'Trial Activated! Opening DealGuard...'
            : 'Activating Free Trial...',
        confirmed: phase === 'confirmed',
        icon: <ArrowRight className="w-4 h-4" />,
      },
      footerNote: 'Instant activation · No credit card needed · Cancel anytime',
    },
  ];

  const paidPlans: PlanCardItem[] = [
    {
      id: 'monthly',
      name: 'DealGuard Pro (Monthly)',
      price: '₹399',
      periodSuffix: '/mo',
      description: 'Monthly recurring creator plan · Billed via Razorpay',
      features: getPaidFeatures('monthly'),
      primaryAction: {
        id: 'activate-monthly-upgrade-btn',
        label: 'Authorize & Subscribe (₹399/mo)',
        onClick: () => handleUpgradeSubscription('monthly'),
        disabled: processing,
        loading: processing && billingCycle === 'monthly',
        loadingLabel: upgradePhaseLabel,
        confirmed: processing && billingCycle === 'monthly' && phase === 'confirmed',
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
    {
      id: 'yearly',
      name: 'DealGuard Pro (Yearly)',
      badge: 'Save 25%',
      badgeTone: 'success',
      price: '₹3,599',
      periodSuffix: '/yr',
      description: 'Annual creator plan · Billed once yearly via Razorpay',
      features: getPaidFeatures('yearly'),
      highlighted: true,
      primaryAction: {
        id: 'activate-start-trial-btn',
        label: 'Authorize & Subscribe (₹3,599/yr)',
        onClick: () => handleUpgradeSubscription('yearly'),
        disabled: processing,
        loading: processing && billingCycle === 'yearly',
        loadingLabel: upgradePhaseLabel,
        confirmed: processing && billingCycle === 'yearly' && phase === 'confirmed',
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col justify-between">
      {/* Top Header */}
      <header className="py-4 px-4 sm:px-6 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-[var(--text-primary)]">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            </div>
            <span className="font-semibold text-[15px] tracking-[-0.015em] text-[var(--text-primary)]">
              DealGuard
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <>
                <span className="text-[13px] text-[var(--text-muted)] hidden sm:inline">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="dg-btn dg-btn-secondary dg-btn-sm"
                >
                  <LogOut className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="dg-btn dg-btn-ghost dg-btn-sm">
                  Log in
                </Link>
                <Link to="/signup" className="dg-btn dg-btn-primary dg-btn-sm">
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center py-10 sm:py-14 px-4 sm:px-6">
        {user && (isTrialActive || isSubActive) ? (
          <div className="w-full max-w-xl">
            <div className="dg-card p-6 sm:p-9 relative">
              {/* REAL SUBSCRIPTION STATUS SECTION */}
              <div className="space-y-6">
                <span className="dg-badge dg-badge-success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {isTrialActive
                      ? 'Your 7-day free trial is active'
                      : 'Your subscription is active'}
                  </span>
                </span>

                <div>
                  <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                    {isTrialActive
                      ? 'Your 7-day free trial is active'
                      : 'Your subscription is active'}
                  </h1>
                  <p className="mt-2 text-[14px] text-[var(--text-secondary)] leading-relaxed">
                    {isTrialActive
                      ? subscription?.subscriptionId
                        ? `You currently have full access to DealGuard. Your trial ends on ${
                            subscription?.trialEnd
                              ? new Date(subscription.trialEnd).toLocaleDateString()
                              : 'the end of your trial'
                          }.`
                        : `You have full access to DealGuard during your cardless 7-day free trial (ends ${
                            subscription?.trialEnd
                              ? new Date(subscription.trialEnd).toLocaleDateString()
                              : 'in 7 days'
                          }) with ₹0 charged and zero automatic billing. Upgrade only if you choose to continue.`
                      : 'You have full unlimited access to DealGuard Pro with deal tracking, follow-up drafts, and AI contract review.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] space-y-2.5 text-[13px]">
                  <div className="flex justify-between text-[var(--text-muted)]">
                    <span>Plan</span>
                    <span className="text-[var(--text-primary)] font-medium">
                      {subscription?.planName || 'DealGuard Pro'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-muted)]">
                    <span>Status</span>
                    <span className="dg-badge dg-badge-success capitalize">
                      {subscription?.status?.toLowerCase()}
                    </span>
                  </div>
                  {subscription?.trialEnd && isTrialActive && (
                    <div className="flex justify-between text-[var(--text-muted)]">
                      <span>Trial ends (no auto-charge)</span>
                      <span className="text-[var(--text-primary)] tabular-nums">
                        {new Date(subscription.trialEnd).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {subscription?.currentPeriodEnd && (
                    <div className="flex justify-between text-[var(--text-muted)]">
                      <span>Next billing date</span>
                      <span className="text-[var(--text-primary)] tabular-nums">
                        {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigate(getAndClearPostAuthRedirect())}
                    className="dg-btn dg-btn-primary w-full"
                  >
                    <span>Open DealGuard Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : !hasUsedTrial ? (
          /* CARDLESS 7-DAY FREE TRIAL FOR ELIGIBLE USERS */
          <div className="w-full max-w-[540px] space-y-5">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 mb-3">
                <span className="dg-badge dg-badge-accent">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>DealGuard Pro</span>
                </span>
              </div>

              <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                Start your 7-day free trial
              </h1>

              <p className="mt-2.5 text-[14px] sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Track outstanding brand deals, invoice deadlines, and license expirations in one calm dashboard. Full access for 7 days.
              </p>
            </div>

            {expiredLinkNotice && (
              <div className="p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] text-[13px] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Verification link notice</p>
                  <p className="mt-0.5 leading-relaxed opacity-95">
                    {expiredLinkNotice}
                  </p>
                </div>
              </div>
            )}

            {user && !isEmailVerified && (
              <div className="p-4 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] space-y-3">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <p className="text-[14px] font-semibold">
                      Please check your email to verify your account before starting your trial.
                    </p>
                    <p className="text-[13px] opacity-95 leading-relaxed">
                      We sent a verification link to{' '}
                      <strong className="font-semibold">{user.email}</strong>. Please click the link in that email to activate your account.
                    </p>
                  </div>
                </div>

                {resendSuccess && (
                  <div className="p-3 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-[13px] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Verification email resent! Please check your inbox and spam folder.</span>
                  </div>
                )}

                {resendError && (
                  <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{resendError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={resendingEmail}
                    onClick={handleResendVerification}
                    className="dg-btn dg-btn-secondary dg-btn-sm"
                  >
                    {resendingEmail ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>Resend verification email</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={handleRefreshVerificationStatus}
                    className="text-[13px] font-medium underline underline-offset-2 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                    <span>I've verified my email (check status)</span>
                  </button>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Trial Notice</p>
                  <p className="mt-0.5 leading-relaxed opacity-95">{errorMessage}</p>
                </div>
              </div>
            )}

            {!user && (
              <div className="p-3.5 rounded-xl bg-[var(--info-bg)] border border-[var(--info-border)] text-[var(--info-text)] text-[13px] flex items-center justify-between gap-3">
                <span>Sign in or create an account to start your trial.</span>
                <Link to="/login" className="font-semibold underline underline-offset-4 shrink-0">
                  Sign in &rarr;
                </Link>
              </div>
            )}

            {/* Shared Trial Card */}
            <PlanCards plans={trialPlan} layout="single-centered" />

            {/* Reassurance Card */}
            <div className="max-w-[460px] mx-auto p-4 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[13px] text-[var(--success-text)] space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Cardless trial — no payment info needed</span>
              </div>
              <p className="leading-relaxed text-[12px] opacity-90">
                Experience DealGuard immediately. You won't be charged anything today, and no payment details are requested to get started.
              </p>
            </div>
          </div>
        ) : (
          /* PAID SUBSCRIPTION UPGRADE FOR USERS WHO ALREADY USED TRIAL */
          <div className="w-full max-w-[900px] space-y-6">
            <div className="text-center max-w-xl mx-auto">
              <div className="inline-flex flex-wrap items-center justify-center gap-2 mb-3">
                <span className="dg-badge dg-badge-accent">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>DealGuard Pro</span>
                </span>
                <span className="text-[12px] text-[var(--text-muted)]">
                  Paid subscription
                </span>
              </div>

              <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                Upgrade to DealGuard Pro
              </h1>

              <p className="mt-2.5 text-[14px] sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                Your 7-day free trial has expired. Subscribe to keep full access to your deals, overdue follow-ups, and AI analyzers.
              </p>
            </div>

            {/* Safe Data & Export Banner */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[13px] text-[var(--text-secondary)] space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
                <span>
                  Your deals, notes, and history remain safely saved. You can export your records anytime—even without upgrading.
                </span>
              </div>
              {user && deals.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        `dealguard-deals-${new Date().toISOString().split('T')[0]}.csv`,
                        exportDealsAsCsv(deals),
                        'text/csv;charset=utf-8;'
                      )
                    }
                    className="dg-btn dg-btn-secondary dg-btn-sm tabular-nums"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV ({deals.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        `dealguard-deals-${new Date().toISOString().split('T')[0]}.json`,
                        exportDealsAsJson(deals),
                        'application/json'
                      )
                    }
                    className="dg-btn dg-btn-secondary dg-btn-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                </div>
              )}
            </div>

            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Subscription Notice</p>
                  <p className="mt-0.5 leading-relaxed opacity-95">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Side-by-side Paid Plan Cards */}
            <PlanCards plans={paidPlans} />

            {/* Pre-checkout ₹5 Verification Disclosure */}
            <div className="p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)] leading-relaxed">
              <strong className="font-semibold">Important mandate verification disclosure:</strong> When setting up a recurring subscription mandate via Razorpay (Card or UPI), your bank may place a temporary <strong className="font-semibold">₹5 verification authorization hold</strong>, which is automatically reversed/refunded per bank and Razorpay processing rules.
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[12px] text-[var(--text-muted)]">
              <span>Secure payment via Razorpay</span>
              <span>·</span>
              <span>1-click cancel in Settings</span>
              <span>·</span>
              <span>Export anytime</span>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-[var(--border)] bg-[var(--bg-surface)] text-center text-[12px] text-[var(--text-muted)]">
        DealGuard © {new Date().getFullYear()} · Secure brand deal management · Razorpay subscriptions
      </footer>
    </div>
  );
};
