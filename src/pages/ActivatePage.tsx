import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Check,
  ArrowRight,
  Clock,
  CreditCard,
  AlertCircle,
  LogOut,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';

export const ActivatePage: React.FC = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const { subscription, loading: subLoading, isPremium, startTrial } = useSubscription();
  const { navigate } = useRouter();

  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If user is not logged in, redirect to login
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
    }
  }, [user, authLoading, navigate]);

  // If user already has an active subscription or valid trial, redirect to dashboard
  useEffect(() => {
    if (!authLoading && !subLoading && user && isPremium) {
      navigate('/app');
    }
  }, [user, isPremium, authLoading, subLoading, navigate]);

  const handleStartTrial = async () => {
    setErrorMessage(null);
    setProcessing(true);

    try {
      const result = await startTrial();
      if (!result.success) {
        setErrorMessage(
          result.error || 'Failed to initialize subscription. Please try again.'
        );
        setProcessing(false);
      } else {
        // Successful verification and update handled in startTrial
        navigate('/app');
      }
    } catch (err: any) {
      console.error('Trial activation error:', err);
      setErrorMessage(err.message || 'An unexpected error occurred. Please try again.');
      setProcessing(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const features = [
    'Overdue payment reminders & tracking',
    'Content usage rights expiry monitoring',
    'Follow-up engine for pending brand deals',
    'Cloud-synchronized deal dashboard',
    'Real-time invoice status updates',
    'Export your complete brand deal data',
  ];

  if (authLoading || subLoading) {
    return (
      <div className="min-h-screen bg-[#090a0d] flex items-center justify-center p-4">
        <div className="space-y-3 text-center">
          <div className="w-6 h-6 border-2 border-zinc-300 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-zinc-400">Verifying subscription status...</p>
        </div>
      </div>
    );
  }

  const hasUsedTrial = Boolean(subscription?.hasUsedTrial);

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col justify-between selection:bg-[#2d1b18] selection:text-[#ffedd5]">
      {/* Top Header */}
      <header className="py-5 px-6 border-b border-white/[0.06] bg-[#090a0d]/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors">
            <div className="w-6 h-6 rounded flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.2} />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-zinc-100">
              DealGuard
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="text-xs font-mono text-zinc-400 hidden sm:inline">
              {user?.email}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 border border-white/[0.06] transition-colors"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-xl">
          <div className="rounded-2xl bg-[#0f1118] border border-white/[0.1] p-6 sm:p-9 shadow-2xl relative">
            {/* Top pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Step 2 of 2: Activate Free Trial</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
              Start your 7-day free trial.
            </h1>

            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Unlock full access to DealGuard Pro. You won't be charged today. After 7 days, your recurring monthly subscription begins at ₹399/month. Cancel anytime.
            </p>

            {/* Error Message */}
            {errorMessage && (
              <div className="mt-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">Trial Activation Notice</p>
                  <p className="mt-0.5 text-rose-300/90 leading-relaxed">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Pricing Summary Card */}
            <div className="mt-6 p-5 rounded-xl bg-zinc-900/60 border border-white/[0.06]">
              <div className="flex items-baseline justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">DealGuard Pro</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Monthly recurring creator plan</p>
                </div>
                <div className="text-right">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                      ₹0
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">today</span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">
                    then ₹399/month
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-zinc-300">
                {features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mandate & Authorization Disclosure */}
            <div className="mt-5 p-3.5 rounded-lg bg-zinc-950/60 border border-white/[0.06] text-[11px] text-zinc-400 space-y-1.5">
              <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
                <CreditCard className="w-3.5 h-3.5" />
                <span>Razorpay Mandate Authorization</span>
              </div>
              <p className="leading-relaxed">
                Razorpay will verify your payment method. Your first recurring charge of ₹399 will be automatically billed exactly 7 days from now. Cancel before the trial ends in your settings to avoid being charged.
              </p>
            </div>

            {/* Main Action Button */}
            <div className="mt-6">
              <button
                id="activate-trial-btn"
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
                    <span>
                      {hasUsedTrial ? 'Subscribe for ₹399/month' : 'Start 7-Day Free Trial'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-zinc-950" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-500 font-mono mt-3">
                <span>Secure 256-bit encryption</span>
                <span>•</span>
                <span>Powered by Razorpay</span>
                <span>•</span>
                <span>Cancel anytime</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-white/[0.06] text-center text-xs text-zinc-500 font-mono">
        DealGuard © {new Date().getFullYear()} • Secure Brand Deal Management
      </footer>
    </div>
  );
};
