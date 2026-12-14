import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Check,
  ArrowRight,
  Clock,
  CreditCard,
  AlertCircle,
  LogOut,
  Sparkles,
  Lock,
  User,
  ExternalLink,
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
import { exportDealsAsCsv, exportDealsAsJson, triggerFileDownload } from '../lib/dealLifecycle';

export const ActivatePage: React.FC = () => {
  const {
    user,
    loading: authLoading,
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

  // Check URL parameters / hash for expired verification links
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

  // If user already has an active subscription/trial, automatically route to dashboard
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

  // Determine if user has already used trial
  const hasUsedTrial = Boolean(
    subscription?.hasUsedTrial ||
    subscription?.status === 'EXPIRED' ||
    subscription?.status === 'PAST_DUE'
  );

  // 1-Click Cardless Free Trial Start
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

  // Paid Subscription Upgrade (Razorpay Checkout) for users who already used their trial
  const handleUpgradeSubscription = async () => {
    setErrorMessage(null);

    if (!user) {
      navigate('/signup');
      return;
    }

    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await upgradeSubscription(billingCycle, (newPhase) => {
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

  const paidFeatures = [
    'Full unlimited access to DealGuard Pro',
    billingCycle === 'monthly'
      ? '₹399/month recurring creator plan'
      : '₹3,599/year annual creator plan (Save 25%)',
    'Automated overdue payment follow-up reminders',
    'Content usage rights expiry monitoring',
    'AI Contract Terms & Content Analyzers',
    'Priority creator support & GST invoices',
    'Cancel anytime with one click',
  ];

  // Derive real status from subscription context / database state
  const rawStatus = subscription?.status || 'NO_SUBSCRIPTION';
  const isTrialActive = rawStatus === 'TRIALING';
  const isSubActive = rawStatus === 'ACTIVE';

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col justify-between selection:bg-[#2d1b18] selection:text-[#ffedd5]">
      {/* Top Header */}
      <header className="py-5 px-6 border-b border-white/[0.06] bg-[#090a0d]/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors"
          >
            <div className="w-6 h-6 rounded flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.2} />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-zinc-100">
              DealGuard
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <>
                <span className="text-xs font-mono text-zinc-400 hidden sm:inline">
                  {user.email}
                </span>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 border border-white/[0.06] transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="px-3.5 py-1.5 rounded-md text-xs font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-xl">
          <div className="rounded-2xl bg-[#0f1118] border border-white/[0.1] p-6 sm:p-9 shadow-2xl relative">
            
            {/* REAL SUBSCRIPTION STATUS SECTION */}
            {user && (isTrialActive || isSubActive) ? (
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    {isTrialActive
                      ? 'Your 7-day free trial is active'
                      : 'Your subscription is active'}
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                    {isTrialActive
                      ? 'Your 7-day free trial is active'
                      : 'Your subscription is active'}
                  </h1>
                  <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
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

                <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                  <div className="flex justify-between text-zinc-400">
                    <span>Plan:</span>
                    <span className="text-white font-medium">
                      {subscription?.planName || 'DealGuard Pro'}
                    </span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>Status:</span>
                    <span className="font-mono text-emerald-400 uppercase">
                      {subscription?.status}
                    </span>
                  </div>
                  {subscription?.trialEnd && isTrialActive && (
                    <div className="flex justify-between text-zinc-400">
                      <span>Trial Ends (No Auto-Charge):</span>
                      <span className="font-mono text-zinc-200">
                        {new Date(subscription.trialEnd).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {subscription?.currentPeriodEnd && (
                    <div className="flex justify-between text-zinc-400">
                      <span>Next Billing Date:</span>
                      <span className="font-mono text-zinc-200">
                        {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => navigate(getAndClearPostAuthRedirect())}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-lg active:scale-[0.99]"
                  >
                    <span>Open DealGuard Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-zinc-950" />
                  </button>
                </div>
              </div>
            ) : !hasUsedTrial ? (
              /* CARDLESS 7-DAY FREE TRIAL FOR ELIGIBLE USERS */
              <div>
                {/* Brand Badge */}
                <div className="flex items-center justify-between mb-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>DealGuard Pro</span>
                  </div>
                  <span className="text-xs font-mono text-emerald-400 font-medium">
                    No Credit Card Required
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  Start your 7-day free trial
                </h1>

                <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Track outstanding brand deals, invoice deadlines, and license expirations in one calm dashboard. Full access for 7 days.
                </p>

                {/* Expired link notice if detected */}
                {expiredLinkNotice && (
                  <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">Verification Link Notice</p>
                      <p className="mt-0.5 text-amber-200/90 leading-relaxed">
                        {expiredLinkNotice}
                      </p>
                    </div>
                  </div>
                )}

                {/* EMAIL VERIFICATION NOTICE FOR AUTHENTICATED UNVERIFIED USERS */}
                {user && !isEmailVerified && (
                  <div className="mt-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-3">
                    <div className="flex items-start gap-3">
                      <Mail className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-1 flex-1">
                        <p className="text-sm font-semibold text-white">
                          Please check your email to verify your account before starting your trial.
                        </p>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                          We sent a verification link to{' '}
                          <strong className="text-white font-mono">{user.email}</strong>.
                          Please click the link in that email to activate your account.
                        </p>
                      </div>
                    </div>

                    {resendSuccess && (
                      <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Verification email resent! Please check your inbox and spam folder.</span>
                      </div>
                    )}

                    {resendError && (
                      <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{resendError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={resendingEmail}
                        onClick={handleResendVerification}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs border border-white/[0.1] transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        {resendingEmail ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Sending...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-3.5 h-3.5 text-zinc-300" />
                            <span>Resend verification email</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={checkingStatus}
                        onClick={handleRefreshVerificationStatus}
                        className="text-xs text-zinc-400 hover:text-white underline inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${checkingStatus ? 'animate-spin' : ''}`} />
                        <span>I've verified my email (Check status)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Error Banner */}
                {errorMessage && (
                  <div className="mt-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">Trial Notice</p>
                      <p className="mt-0.5 text-rose-300/90 leading-relaxed">{errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Free Trial Card */}
                <div className="mt-5 p-5 rounded-xl bg-zinc-900/60 border border-white/[0.06]">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        DealGuard Pro
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        7-day unlimited trial • All features included
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-baseline justify-end gap-1">
                        <span className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                          ₹0
                        </span>
                        <span className="text-xs text-emerald-400 font-mono">for 7 days</span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400 block mt-0.5">
                        Then ₹399/mo or ₹3,599/yr only if you upgrade
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-2.5 text-xs text-zinc-300">
                    {trialFeatures.map((feature) => (
                      <div key={feature} className="flex items-center gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reassurance Card */}
                <div className="mt-4 p-3.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/20 text-xs text-emerald-200/90 space-y-1">
                  <div className="flex items-center gap-2 font-medium text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Cardless Trial — No Payment Info Needed</span>
                  </div>
                  <p className="text-zinc-300/90 leading-relaxed text-[11px]">
                    Experience DealGuard immediately. You won't be charged anything today, and no payment details are requested to get started.
                  </p>
                </div>

                {/* Unauthenticated notice: ONLY show if not signed in */}
                {!user && (
                  <div className="mt-4 p-3.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300 flex items-center justify-between">
                    <span>Sign in or create an account to start your trial.</span>
                    <Link
                      to="/login"
                      className="font-medium underline hover:text-white"
                    >
                      Sign in →
                    </Link>
                  </div>
                )}

                {/* Main Prominent Cardless CTA */}
                <div className="mt-6">
                  <button
                    id="activate-start-trial-btn"
                    type="button"
                    onClick={handleStartCardlessTrial}
                    disabled={processing || Boolean(user && !isEmailVerified)}
                    className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold transition-all shadow-lg active:scale-[0.99] disabled:cursor-not-allowed ${
                      phase === 'confirmed'
                        ? 'bg-emerald-400 text-zinc-950 font-bold'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-60'
                    }`}
                  >
                    {processing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin shrink-0" />
                        <span>
                          {phase === 'confirmed' ? 'Trial Activated! Opening DealGuard...' : 'Activating Free Trial...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Start 7-Day Free Trial</span>
                        <ArrowRight className="w-4 h-4 text-zinc-950" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500 font-mono mt-3">
                    <span>Instant activation</span>
                    <span>•</span>
                    <span>No credit card needed</span>
                    <span>•</span>
                    <span>Cancel anytime</span>
                  </div>
                </div>
              </div>
            ) : (
              /* PAID SUBSCRIPTION UPGRADE FOR USERS WHO ALREADY USED TRIAL */
              <div>
                {/* Brand Badge */}
                <div className="flex items-center justify-between mb-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>DealGuard Pro</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-400">
                    Paid Subscription
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  Upgrade to DealGuard Pro
                </h1>

                <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Your 7-day free trial has expired. Subscribe to keep full access to your deals, overdue follow-ups, and AI analyzers.
                </p>

                {/* Safe Data & Export Banner */}
                <div className="mt-4 p-3.5 rounded-xl bg-zinc-900/80 border border-white/[0.08] text-xs text-zinc-300 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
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
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors"
                      >
                        <Download className="w-3 h-3" />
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
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors"
                      >
                        <Download className="w-3 h-3" />
                        <span>Export JSON</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Plan Toggle (Monthly / Yearly) */}
                <div className="mt-5 p-1 rounded-xl bg-zinc-900/90 border border-white/[0.08] grid grid-cols-2 gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`py-2 px-3 rounded-lg font-medium transition-all ${
                      billingCycle === 'monthly'
                        ? 'bg-zinc-800 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Monthly (₹399/mo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`py-2 px-3 rounded-lg font-medium transition-all flex items-center justify-center gap-1.5 ${
                      billingCycle === 'yearly'
                        ? 'bg-zinc-800 text-white shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span>Yearly (₹3,599/yr)</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-mono">
                      Save 25%
                    </span>
                  </button>
                </div>

                {/* Error Banner */}
                {errorMessage && (
                  <div className="mt-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">Subscription Notice</p>
                      <p className="mt-0.5 text-rose-300/90 leading-relaxed">{errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Paid Pricing Card */}
                <div className="mt-5 p-5 rounded-xl bg-zinc-900/60 border border-white/[0.06]">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {billingCycle === 'monthly'
                          ? 'DealGuard Pro (Monthly)'
                          : 'DealGuard Pro (Yearly)'}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {billingCycle === 'monthly'
                          ? 'Monthly recurring creator plan'
                          : 'Annual creator plan • Billed once yearly'}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-baseline justify-end gap-1">
                        <span className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                          {billingCycle === 'monthly' ? '₹399' : '₹3,599'}
                        </span>
                        <span className="text-xs text-zinc-400 font-mono">
                          {billingCycle === 'monthly' ? '/mo' : '/yr'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400 block mt-0.5">
                        Billed via Razorpay
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-2.5 text-xs text-zinc-300">
                    {paidFeatures.map((feature) => (
                      <div key={feature} className="flex items-center gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pre-checkout ₹5 Verification Disclosure */}
                <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
                  <strong className="text-amber-300">Important Mandate Verification Disclosure:</strong> When setting up a recurring subscription mandate via Razorpay (Card or UPI), your bank may place a temporary <strong>₹5 verification authorization hold</strong>, which is automatically reversed/refunded per bank and Razorpay processing rules.
                </div>

                {/* Paid Upgrade CTA */}
                <div className="mt-5">
                  <button
                    id="activate-start-trial-btn"
                    type="button"
                    onClick={handleUpgradeSubscription}
                    disabled={processing}
                    className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold transition-all shadow-lg active:scale-[0.99] disabled:cursor-not-allowed ${
                      phase === 'confirmed'
                        ? 'bg-emerald-400 text-zinc-950 font-bold'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-60'
                    }`}
                  >
                    {processing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin shrink-0" />
                        <span>
                          {phase === 'initiating' && 'Opening Razorpay Checkout...'}
                          {phase === 'checkout' && 'Processing Payment...'}
                          {phase === 'verifying' && 'Verifying Payment Signature...'}
                          {phase === 'confirming' && 'Activating Subscription...'}
                          {phase === 'confirmed' && 'Subscription Confirmed! Opening DealGuard...'}
                          {phase === 'idle' && 'Opening Razorpay Checkout...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Authorize &amp; Subscribe ({billingCycle === 'monthly' ? '₹399/mo' : '₹3,599/yr'})</span>
                        <ArrowRight className="w-4 h-4 text-zinc-950" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500 font-mono mt-3">
                    <span>Secure payment via Razorpay</span>
                    <span>•</span>
                    <span>1-click cancel in Settings</span>
                    <span>•</span>
                    <span>Export anytime</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-white/[0.06] text-center text-xs text-zinc-500 font-mono">
        DealGuard © {new Date().getFullYear()} • Secure Brand Deal Management • Razorpay Subscriptions
      </footer>
    </div>
  );
};

