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
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription, TrialActivationPhase } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';

export const ActivatePage: React.FC = () => {
  const {
    user,
    loading: authLoading,
    signOut,
    isEmailVerified,
    resendVerificationEmail,
    refreshUser,
  } = useAuth();
  const { subscription, loading: subLoading, isPremium, startTrial } = useSubscription();
  const { navigate } = useRouter();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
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
      navigate('/app');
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

  const handleStartTrial = async () => {
    setErrorMessage(null);

    // If user is not authenticated yet, guide them to signup/login first
    if (!user) {
      navigate('/signup');
      return;
    }

    // If authenticated but unverified, require email verification
    if (!isEmailVerified) {
      setErrorMessage(
        'Please check your email to verify your account before starting your trial.'
      );
      return;
    }

    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await startTrial(billingCycle, (newPhase) => {
        setPhase(newPhase);
      });

      if (result.success) {
        // Successful verification and state update completed -> redirect to dashboard
        setPhase('confirmed');
        // Give user instantaneous feedback and redirect
        setTimeout(() => {
          navigate('/app');
        }, 400);
      } else {
        const rawErr = result.error || '';
        let cleanErr = "We couldn't verify your subscription. Please try again.";
        if (rawErr.includes('cancelled') || rawErr.includes('closed')) {
          cleanErr = 'Subscription authorization was cancelled. You have not been charged.';
        } else if (rawErr.includes('connection') || rawErr.includes('network') || rawErr.includes('gateway')) {
          cleanErr = 'Unable to load payment checkout. Please check your connection and try again.';
        }
        setErrorMessage(cleanErr);
        setPhase('idle');
        setProcessing(false);
      }
    } catch (err: any) {
      console.error('Trial activation error:', err);
      const rawMsg = err.message || '';
      let cleanMsg = "We couldn't verify your subscription. Please try again.";
      if (rawMsg.includes('cancelled') || rawMsg.includes('closed')) {
        cleanMsg = 'Subscription authorization was cancelled. You have not been charged.';
      } else if (rawMsg.includes('connection') || rawMsg.includes('network') || rawMsg.includes('gateway') || rawMsg.includes('load')) {
        cleanMsg = 'Unable to load payment checkout. Please check your connection and try again.';
      }
      setErrorMessage(cleanMsg);
      setPhase('idle');
      setProcessing(false);
    } finally {
      // Safety net: ensure loading state never stays indefinitely locked if not confirmed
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

  const features = [
    '7-day free trial with full platform access',
    '₹5 refundable authorization today (released back to your account)',
    billingCycle === 'monthly'
      ? '₹399/month after trial'
      : '₹3,599/year after trial (Save 25%)',
    'Cancel anytime before the trial ends to avoid recurring charges',
    'Automated overdue payment follow-up reminders',
    'Content usage rights expiry monitoring',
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
                      ? `You currently have full premium access to DealGuard. Your first recurring charge will occur on ${
                          subscription?.trialEnd
                            ? new Date(subscription.trialEnd).toLocaleDateString()
                            : 'the end of your trial'
                        }.`
                      : 'You have full unlimited access to DealGuard Pro with automated tracking and notifications.'}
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
                      <span>Trial Ends:</span>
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
                    onClick={() => navigate('/app')}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-lg active:scale-[0.99]"
                  >
                    <span>Open DealGuard Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-zinc-950" />
                  </button>
                </div>
              </div>
            ) : (
              /* BEFORE ACTIVATION: MAIN OFFER */
              <div>
                {/* Brand Badge */}
                <div className="flex items-center justify-between mb-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>DealGuard Pro</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-400">
                    7-Day Free Trial
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  Start your 7-day free trial
                </h1>

                <p className="mt-2 text-sm sm:text-base font-medium text-amber-300/90 font-mono">
                  {billingCycle === 'monthly'
                    ? '₹399/month after your 7-day free trial'
                    : '₹3,599/year after your 7-day free trial (save 25%)'}
                </p>

                <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Track outstanding brand deals, invoice deadlines, and license expirations in one calm dashboard.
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
                      <p className="font-medium">Subscription Activation Notice</p>
                      <p className="mt-0.5 text-rose-300/90 leading-relaxed">{errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Clear Pricing Disclosure Card */}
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
                          ₹5
                        </span>
                        <span className="text-xs text-zinc-400 font-mono">today</span>
                      </div>
                      <span className="text-[11px] font-mono text-amber-300/90 block">
                        Refundable authorization
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 block mt-0.5">
                        {billingCycle === 'monthly' ? '₹399/month after trial' : '₹3,599/year after trial'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-2.5 text-xs text-zinc-300">
                    {features.map((feature) => (
                      <div key={feature} className="flex items-center gap-2.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Explanation of ₹5 authorization & refund policy */}
                <div className="mt-4 p-3.5 rounded-xl bg-zinc-950/90 border border-amber-500/25 text-xs text-amber-200/90 space-y-1.5">
                  <div className="flex items-center gap-2 font-medium text-amber-300">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>₹5 Refundable Authorization & 7-Day Free Trial</span>
                  </div>
                  <p className="text-zinc-300/90 leading-relaxed text-[11px]">
                    Razorpay requires a temporary <strong>₹5 refundable authorization hold</strong> to verify your card or UPI recurring mandate. This ₹5 is automatically released / refunded back to your account by your bank within 24 to 48 hours.
                  </p>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">
                    Your first recurring subscription charge of{' '}
                    <strong>{billingCycle === 'monthly' ? '₹399' : '₹3,599'}</strong> will only occur after your 7-day free trial ends. You can cancel anytime before the trial ends without being charged recurring fees.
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

                {/* Main Prominent CTA */}
                <div className="mt-6">
                  <button
                    id="activate-start-trial-btn"
                    type="button"
                    onClick={handleStartTrial}
                    disabled={processing || Boolean(user && !isEmailVerified)}
                    className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold transition-all shadow-lg active:scale-[0.99] disabled:cursor-not-allowed ${
                      phase === 'confirmed'
                        ? 'bg-emerald-400 text-zinc-950 font-bold'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-60'
                    }`}
                  >
                    {processing ? (
                      <>
                        {phase === 'confirmed' ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-zinc-950 shrink-0" />
                            <span>Subscription Confirmed! Opening DealGuard...</span>
                          </>
                        ) : (
                          <>
                            <div className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin shrink-0" />
                            <span>
                              {phase === 'initiating' && 'Preparing Secure Checkout...'}
                              {phase === 'checkout' && 'Opening Razorpay Checkout...'}
                              {phase === 'verifying' && 'Verifying Payment Authorization...'}
                              {phase === 'confirming' && 'Confirming Subscription...'}
                              {phase === 'idle' && 'Opening Razorpay Checkout...'}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <span>Start 7-Day Free Trial</span>
                        <ArrowRight className="w-4 h-4 text-zinc-950" />
                      </>
                    )}
                  </button>

                  {/* Informative verification badge */}
                  {(phase === 'verifying' || phase === 'confirming') && (
                    <div className="mt-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center text-xs text-amber-300 animate-pulse">
                      Cryptographically verifying payment authorization with Razorpay and synchronizing subscription status...
                    </div>
                  )}

                  {phase === 'confirmed' && (
                    <div className="mt-3 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center text-xs text-emerald-300 font-medium">
                      ✓ Payment verified and subscription confirmed! Moving you into DealGuard...
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500 font-mono mt-3">
                    <span>Secure mandate via Razorpay</span>
                    <span>•</span>
                    <span>₹5 Refundable Auth</span>
                    <span>•</span>
                    <span>Cancel anytime</span>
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

