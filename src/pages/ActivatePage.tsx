import React, { useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';

export const ActivatePage: React.FC = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const { subscription, loading: subLoading, isPremium, startTrial } = useSubscription();
  const { navigate } = useRouter();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If user already has an active subscription/trial, automatically route to dashboard
  React.useEffect(() => {
    if (isPremium && !subLoading) {
      navigate('/app');
    }
  }, [isPremium, subLoading, navigate]);

  const handleStartTrial = async () => {
    setErrorMessage(null);

    // If user is not authenticated yet, guide them to signup/login first
    if (!user) {
      navigate('/signup');
      return;
    }

    setProcessing(true);

    try {
      const result = await startTrial(billingCycle);
      if (result.success) {
        // Successful verification and state update completed -> redirect to dashboard
        navigate('/app');
      } else {
        setErrorMessage(
          result.error || "We couldn't verify your subscription. Please try again."
        );
        setProcessing(false);
      }
    } catch (err: any) {
      console.error('Trial activation error:', err);
      setErrorMessage(err.message || "We couldn't verify your subscription. Please try again.");
      setProcessing(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const features = [
    '7 days free with full platform access',
    billingCycle === 'monthly'
      ? 'Then ₹399/month recurring monthly plan'
      : 'Then ₹3,599/year recurring annual plan (Save 25%)',
    'Cancel anytime before trial ends to avoid charges',
    'Secure recurring mandate authorization through Razorpay',
    'Automated overdue payment follow-up reminders',
    'Content usage rights expiry monitoring',
  ];

  // Derive real status from subscription context / database state
  const rawStatus = subscription?.status || 'NO_SUBSCRIPTION';
  const isTrialActive = rawStatus === 'TRIALING';
  const isSubActive = rawStatus === 'ACTIVE';
  const hasUsedTrial = Boolean(subscription?.hasUsedTrial);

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
                    7-Day Trial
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

                {/* Clear Explanation Card */}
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
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                          ₹0
                        </span>
                        <span className="text-xs text-zinc-400 font-mono">today</span>
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {billingCycle === 'monthly' ? 'then ₹399/month' : 'then ₹3,599/year'}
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

                {/* Note: You won't be charged today */}
                <div className="mt-4 p-3 rounded-lg bg-zinc-950/80 border border-amber-500/20 text-[12px] text-amber-200/90 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <strong>Important:</strong> You won't be charged {billingCycle === 'monthly' ? '₹399' : '₹3,599'} today. Your recurring billing starts after your 7-day free trial.
                  </span>
                </div>

                {/* Unauthenticated notice */}
                {!user && (
                  <div className="mt-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-300 flex items-center justify-between">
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
                    disabled={processing}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-lg active:scale-[0.99] disabled:opacity-50"
                  >
                    {processing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                        <span>Opening Razorpay Checkout...</span>
                      </>
                    ) : (
                      <>
                        <span>Start 7-Day Free Trial</span>
                        <ArrowRight className="w-4 h-4 text-zinc-950" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500 font-mono mt-3">
                    <span>Secure payment through Razorpay</span>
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
