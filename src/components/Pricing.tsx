import React, { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';

interface PricingProps {
  onStartFree: () => void;
}

export const Pricing: React.FC<PricingProps> = ({ onStartFree }) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const features = [
    'Unlimited brand deal tracking',
    'Invoice & overdue payment visibility',
    'Customizable follow-up reminders & drafts',
    'Usage-rights & exclusivity alerts',
    'AI contract & invoice extraction',
    'CSV & JSON data export anytime',
  ];

  const handleStartClick = () => {
    try {
      localStorage.setItem('dealguard_preferred_cycle', billingCycle);
    } catch {}
    onStartFree();
  };

  return (
    <section
      id="pricing"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <span className="text-[13px] font-medium text-[var(--accent)]">
          Transparent pricing
        </span>

        <h2 className="mt-2.5 text-[clamp(1.85rem,3.6vw,2.65rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.18]">
          Small enough to keep forever.
        </h2>

        <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] max-w-xl mx-auto leading-[1.6]">
          Start with a cardless 7-day free trial (₹0 charged, zero auto-charge). Upgrade to Monthly or Annual only if DealGuard saves you time.
        </p>

        {/* Billing Cycle Toggle */}
        <div className="mt-8 inline-flex items-center p-1 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px]">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer tabular-nums ${
              billingCycle === 'monthly'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Monthly · ₹399/mo
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors inline-flex items-center gap-2 cursor-pointer tabular-nums ${
              billingCycle === 'yearly'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>Annual · ₹3,599/yr</span>
            <span className="dg-badge dg-badge-success">
              Save 25%
            </span>
          </button>
        </div>

        {/* Single Primary Plan Card */}
        <div className="mt-7 max-w-md mx-auto dg-card p-7 sm:p-9 text-left relative">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
              Creator Pro ({billingCycle === 'monthly' ? 'Monthly' : 'Annual'})
            </h3>
            <span className="dg-badge dg-badge-accent">
              Full access
            </span>
          </div>

          <div className="mt-5 flex items-baseline gap-2">
            <span className="text-[40px] sm:text-[48px] font-semibold text-[var(--text-primary)] tracking-[-0.025em] leading-none tabular-nums">
              {billingCycle === 'monthly' ? '₹399' : '₹3,599'}
            </span>
            <span className="text-[14px] text-[var(--text-muted)] tabular-nums">
              {billingCycle === 'monthly' ? '/ month' : '/ year (₹300/mo)'}
            </span>
          </div>

          <p className="mt-3 text-[13px] font-medium text-[var(--accent)] tabular-nums">
            7-day free trial · ₹0 today · No credit card or auto-charge
          </p>

          <p className="mt-1.5 text-[13px] text-[var(--text-muted)] leading-relaxed">
            If you later choose a paid plan via Razorpay, banks may place a temporary refundable ₹5 mandate check.
          </p>

          <div className="mt-7 pt-6 border-t border-[var(--border)] space-y-3">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-3 text-[14px] text-[var(--text-secondary)]">
                <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <button
              id="pricing-cta-btn"
              onClick={handleStartClick}
              className="dg-btn dg-btn-primary w-full"
            >
              <span>Start 7-day free trial</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-center text-[12px] text-[var(--text-muted)] mt-3">
              1-click instant cancellation in Settings · Export anytime
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
