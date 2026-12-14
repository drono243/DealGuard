import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useSubscription, TrialActivationPhase } from '../contexts/SubscriptionContext';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose }) => {
  const { upgradeSubscription } = useSubscription();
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

  if (!isOpen) return null;

  const handleUpgrade = async () => {
    setErrorMessage(null);
    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await upgradeSubscription(billingCycle, (newPhase) => {
        setPhase(newPhase);
      });

      if (result.success) {
        setPhase('confirmed');
        setTimeout(() => {
          setProcessing(false);
          setPhase('idle');
          onClose();
        }, 1200);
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
      console.error('Upgrade error:', err);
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
    }
  };

  const features = [
    'Invoice & overdue follow-up visibility + polite drafts',
    'Deliverable milestones & deal closure history',
    'Content usage rights expiry monitoring',
    'AI Contract Terms Checker & deal extraction',
    'Instant 1-click cancellation & data export anytime',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-[#0f1118] border border-white/[0.1] rounded-2xl p-6 sm:p-7 shadow-2xl relative animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={processing}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand / Header */}
        <div className="flex items-center gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>DealGuard Pro</span>
          </div>
          <span className="text-xs font-mono text-zinc-400">Voluntary Paid Upgrade</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
          Upgrade to DealGuard Pro
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mt-1 leading-relaxed">
          Keep full access to deal tracking, contract review, and follow-up drafts. Cancel with 1 click anytime.
        </p>

        {/* Plan Selector */}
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

        {/* Pricing Summary */}
        <div className="mt-4 p-4 rounded-xl bg-zinc-900/50 border border-white/[0.06]">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-sm font-semibold text-white">
                {billingCycle === 'monthly' ? 'Monthly Plan' : 'Annual Plan'}
              </span>
              <span className="text-xs text-zinc-400 block mt-0.5">
                Billed securely via Razorpay ({billingCycle === 'monthly' ? 'renews monthly' : 'renews annually'})
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-semibold text-white font-mono">
                {billingCycle === 'monthly' ? '₹399' : '₹3,599'}
              </span>
              <span className="text-xs text-zinc-400 font-mono ml-1">
                {billingCycle === 'monthly' ? '/month' : '/year'}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-white/[0.06] space-y-2 text-xs text-zinc-300">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pre-checkout ₹5 Mandate Verification Disclosure */}
        <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
          <strong className="text-amber-300">Razorpay Mandate Verification Note:</strong> When authorizing a recurring Card or UPI subscription via Razorpay, your bank may place a temporary <strong>₹5 verification hold</strong> that is automatically reversed/refunded by your bank/Razorpay.
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">Payment Notice</p>
              <p className="mt-0.5 text-rose-300/90 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={processing}
            className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold transition-all shadow-lg active:scale-[0.99] disabled:cursor-not-allowed ${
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
                  {phase === 'checkout' && 'Processing Checkout...'}
                  {phase === 'verifying' && 'Verifying Payment Signature...'}
                  {phase === 'confirming' && 'Activating Subscription...'}
                  {phase === 'confirmed' && 'Subscription Confirmed!'}
                  {phase === 'idle' && 'Opening Razorpay Checkout...'}
                </span>
              </>
            ) : (
              <>
                <span>Authorize &amp; Subscribe • {billingCycle === 'monthly' ? '₹399/mo' : '₹3,599/yr'}</span>
                <ArrowRight className="w-4 h-4 text-zinc-950" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500 font-mono">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-zinc-400" />
              Razorpay Secured
            </span>
            <span>•</span>
            <span>Instant activation</span>
            <span>•</span>
            <span>Cancel anytime</span>
          </div>
        </div>
      </div>
    </div>
  );
};
