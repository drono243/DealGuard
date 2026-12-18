import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PlanCards, PlanCardItem } from './PlanCards';

interface PricingProps {
  onStartFree: () => void;
}

export const Pricing: React.FC<PricingProps> = ({ onStartFree }) => {
  const features = [
    'Unlimited brand deal tracking',
    'Invoice & overdue payment visibility',
    'Customizable follow-up reminders & drafts',
    'Usage-rights & exclusivity alerts',
    'AI contract & invoice extraction',
    'CSV & JSON data export anytime',
  ];

  const handleStartClick = (cycle: 'monthly' | 'yearly') => {
    try {
      localStorage.setItem('dealguard_preferred_cycle', cycle);
    } catch {}
    onStartFree();
  };

  const plans: PlanCardItem[] = [
    {
      id: 'monthly',
      name: 'Creator Pro (Monthly)',
      badge: 'Full access',
      badgeTone: 'neutral',
      price: '₹399',
      periodSuffix: '/ month',
      description: '7-day free trial · ₹0 today · No credit card or auto-charge',
      features,
      primaryAction: {
        id: 'pricing-cta-btn',
        label: 'Start 7-day free trial',
        onClick: () => handleStartClick('monthly'),
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
    {
      id: 'yearly',
      name: 'Creator Pro (Annual)',
      badge: 'Save 25%',
      badgeTone: 'success',
      price: '₹3,599',
      periodSuffix: '/ year (₹300/mo)',
      description: '7-day free trial · ₹0 today · No credit card or auto-charge',
      features,
      highlighted: true,
      primaryAction: {
        id: 'pricing-annual-cta-btn',
        label: 'Start 7-day free trial',
        onClick: () => handleStartClick('yearly'),
        icon: <ArrowRight className="w-4 h-4" />,
      },
    },
  ];

  return (
    <section
      id="pricing"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
        <span className="text-[13px] font-medium text-[var(--accent)]">
          Transparent pricing
        </span>

        <h2 className="mt-2.5 text-[clamp(1.85rem,3.6vw,2.65rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.18]">
          Small enough to keep forever.
        </h2>

        <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto leading-[1.6]">
          Start with a cardless 7-day free trial (₹0 charged, zero auto-charge). Upgrade to Monthly or Annual only if DealGuard saves you time.
        </p>

        <div className="mt-10 sm:mt-12">
          <PlanCards plans={plans} />
        </div>

        <div className="mt-6 max-w-[900px] mx-auto space-y-1.5 text-[12px] sm:text-[13px] text-[var(--text-muted)] leading-relaxed">
          <p>
            If you later choose a paid plan via Razorpay, banks may place a temporary refundable ₹5 mandate check.
          </p>
          <p>
            1-click instant cancellation in Settings · Export anytime
          </p>
        </div>
      </div>
    </section>
  );
};
