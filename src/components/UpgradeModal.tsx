import React, { useState } from 'react';
import {
  X,
  Check,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-black/40">
      <div
        className="dg-modal-panel w-full sm:max-w-lg h-[100dvh] sm:h-auto sm:max-h-[90vh] bg-[var(--bg-surface)] border border-[var(--border)] sm:rounded-2xl p-6 sm:p-8 relative overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={processing}
          className="absolute top-5 right-5 w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors disabled:opacity-50 cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand / Header */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="dg-badge dg-badge-accent">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>DealGuard Pro</span>
          </span>
          <span className="text-[12px] text-[var(--text-muted)]">Voluntary paid upgrade</span>
        </div>

        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
          Upgrade to DealGuard Pro
        </h2>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1 leading-relaxed">
          Keep full access to deal tracking, contract review, and follow-up drafts. Cancel with 1 click anytime.
        </p>

        {/* Plan Selector */}
        <div className="mt-5 p-1 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] grid grid-cols-2 gap-1 text-[13px]">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`py-2 px-3 rounded-lg font-medium transition-colors cursor-pointer tabular-nums ${
              billingCycle === 'monthly'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Monthly (₹399/mo)
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`py-2 px-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer tabular-nums ${
              billingCycle === 'yearly'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>Yearly (₹3,599/yr)</span>
            <span className="dg-badge dg-badge-success">
              Save 25%
            </span>
          </button>
        </div>

        {/* Pricing Summary */}
        <div className="mt-4 p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)]">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <span className="text-[15px] font-semibold text-[var(--text-primary)]">
                {billingCycle === 'monthly' ? 'Monthly plan' : 'Annual plan'}
              </span>
              <span className="text-[12px] text-[var(--text-muted)] block mt-0.5">
                Billed securely via Razorpay ({billingCycle === 'monthly' ? 'renews monthly' : 'renews annually'})
              </span>
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <span className="text-[24px] font-semibold text-[var(--text-primary)]">
                {billingCycle === 'monthly' ? '₹399' : '₹3,599'}
              </span>
              <span className="text-[13px] text-[var(--text-muted)] ml-1">
                {billingCycle === 'monthly' ? '/month' : '/year'}
              </span>
            </div>
          </div>

          <div className="mt-3.5 pt-3.5 border-t border-[var(--border)] space-y-2 text-[13px] text-[var(--text-secondary)]">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pre-checkout ₹5 Mandate Verification Disclosure */}
        <div className="mt-4 p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)] leading-relaxed">
          <strong className="font-semibold">Razorpay mandate verification note:</strong> When authorizing a recurring Card or UPI subscription via Razorpay, your bank may place a temporary <strong className="font-semibold">₹5 verification hold</strong> that is automatically reversed/refunded by your bank/Razorpay.
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="mt-4 p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Payment Notice</p>
              <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={processing}
            className={`dg-btn w-full ${
              phase === 'confirmed'
                ? 'bg-[var(--success-text)] text-white'
                : 'dg-btn-primary'
            }`}
          >
            {processing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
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
                <span className="tabular-nums">
                  Authorize &amp; Subscribe · {billingCycle === 'monthly' ? '₹399/mo' : '₹3,599/yr'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center gap-3 text-[12px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
              Razorpay secured
            </span>
            <span>·</span>
            <span>Instant activation</span>
            <span>·</span>
            <span>Cancel anytime</span>
          </div>
        </div>
      </div>
    </div>
  );
};
