import React, { useState } from 'react';
import {
  X,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useSubscription, TrialActivationPhase } from '../contexts/SubscriptionContext';
import { PlanCards, PlanCardItem } from './PlanCards';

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
  const modalPanelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const firstFocusable = modalPanelRef.current?.querySelector<HTMLElement>(
      'button:not([disabled]), a[href]'
    );
    firstFocusable?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processing) {
        onClose();
        return;
      }
      if (e.key === 'Tab' && modalPanelRef.current) {
        const focusable = modalPanelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [isOpen, processing, onClose]);

  if (!isOpen) return null;

  const handleUpgrade = async (targetCycle?: 'monthly' | 'yearly') => {
    const chosenCycle = targetCycle ?? billingCycle;
    setBillingCycle(chosenCycle);
    setErrorMessage(null);
    setProcessing(true);
    setPhase('initiating');

    try {
      const result = await upgradeSubscription(chosenCycle, (newPhase) => {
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

  const phaseLabel =
    phase === 'initiating'
      ? 'Opening Razorpay Checkout...'
      : phase === 'checkout'
      ? 'Processing Checkout...'
      : phase === 'verifying'
      ? 'Verifying Payment Signature...'
      : phase === 'confirming'
      ? 'Activating Subscription...'
      : phase === 'confirmed'
      ? 'Subscription Confirmed!'
      : 'Opening Razorpay Checkout...';

  const plans: PlanCardItem[] = [
    {
      id: 'monthly',
      name: 'Monthly plan',
      price: '₹399',
      periodSuffix: '/month',
      description: 'Billed securely via Razorpay (renews monthly)',
      features,
      primaryAction: {
        label: 'Authorize & Subscribe · ₹399/mo',
        onClick: () => handleUpgrade('monthly'),
        disabled: processing,
        loading: processing && billingCycle === 'monthly',
        loadingLabel: phaseLabel,
        confirmed: processing && billingCycle === 'monthly' && phase === 'confirmed',
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
    {
      id: 'yearly',
      name: 'Annual plan',
      badge: 'Save 25%',
      badgeTone: 'success',
      price: '₹3,599',
      periodSuffix: '/year',
      description: 'Billed securely via Razorpay (renews annually)',
      features,
      highlighted: true,
      primaryAction: {
        label: 'Authorize & Subscribe · ₹3,599/yr',
        onClick: () => handleUpgrade('yearly'),
        disabled: processing,
        loading: processing && billingCycle === 'yearly',
        loadingLabel: phaseLabel,
        confirmed: processing && billingCycle === 'yearly' && phase === 'confirmed',
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-black/40"
      onClick={() => {
        if (!processing) onClose();
      }}
    >
      <div
        ref={modalPanelRef}
        className="dg-modal-panel w-full sm:max-w-[920px] h-[100dvh] sm:h-auto sm:max-h-[90vh] bg-[var(--bg-page)] border border-[var(--border)] sm:rounded-2xl p-6 sm:p-8 relative overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
        onClick={(e) => e.stopPropagation()}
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
        <div className="text-center max-w-xl mx-auto">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 mb-3">
            <span className="dg-badge dg-badge-accent">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>DealGuard Pro</span>
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">Voluntary paid upgrade</span>
          </div>

          <h2
            id="upgrade-modal-title"
            className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight"
          >
            Upgrade to DealGuard Pro
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)] mt-2 leading-relaxed">
            Keep full access to deal tracking, contract review, and follow-up drafts. Cancel with 1 click anytime.
          </p>
        </div>

        {/* Error message */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-5 max-w-[900px] mx-auto p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5 text-left"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Payment Notice</p>
              <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Side-by-side Plan Cards */}
        <div className="mt-6">
          <PlanCards plans={plans} />
        </div>

        {/* Pre-checkout ₹5 Mandate Verification Disclosure */}
        <div className="mt-5 max-w-[900px] mx-auto p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)] leading-relaxed text-left">
          <strong className="font-semibold">Razorpay mandate verification note:</strong> When authorizing a recurring Card or UPI subscription via Razorpay, your bank may place a temporary <strong className="font-semibold">₹5 verification hold</strong> that is automatically reversed/refunded by your bank/Razorpay.
        </div>

        {/* Footer trust line */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[12px] text-[var(--text-muted)]">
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
  );
};
