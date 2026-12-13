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
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#08090c] relative"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
          Transparent Pricing
        </span>

        <h2 className="mt-3 text-[clamp(2rem,3.8vw,2.8rem)] font-semibold tracking-tight text-white leading-tight">
          Small enough to keep forever.
        </h2>

        <p className="mt-4 text-sm sm:text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
          Start with a cardless 7-day free trial (₹0 charged, zero auto-charge). Upgrade to Monthly or Annual only if DealGuard saves you time.
        </p>

        {/* Billing Cycle Toggle */}
        <div className="mt-8 inline-flex items-center p-1 rounded-xl bg-zinc-900/90 border border-white/[0.08] text-xs">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              billingCycle === 'monthly'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Monthly • ₹399/mo
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors inline-flex items-center gap-2 ${
              billingCycle === 'yearly'
                ? 'bg-zinc-800 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Annual • ₹3,599/yr</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 font-mono text-[10px]">
              Save 25%
            </span>
          </button>
        </div>

        {/* Single Primary Plan Card */}
        <div className="mt-6 max-w-md mx-auto rounded-xl bg-[#0f1118] border border-white/[0.1] p-7 sm:p-9 text-left relative shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-white tracking-tight">
              Creator Pro ({billingCycle === 'monthly' ? 'Monthly' : 'Annual'})
            </h3>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-zinc-800 border border-white/[0.08] text-zinc-300">
              Full Access
            </span>
          </div>

          <div className="mt-5 flex items-baseline gap-2">
            <span className="text-4xl sm:text-5xl font-semibold text-white font-mono tracking-tight">
              {billingCycle === 'monthly' ? '₹399' : '₹3,599'}
            </span>
            <span className="text-sm text-zinc-400 font-mono">
              {billingCycle === 'monthly' ? '/ month' : '/ year (₹300/mo)'}
            </span>
          </div>

          <p className="mt-2 text-xs text-amber-300/90 font-mono">
            7-day free trial • ₹0 today • No credit card or auto-charge
          </p>

          <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-normal">
            If you later choose a paid plan via Razorpay, banks may place a temporary refundable ₹5 mandate check.
          </p>

          <div className="mt-7 pt-6 border-t border-white/[0.06] space-y-3">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-3 text-xs sm:text-sm text-zinc-300">
                <Check className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <button
              id="pricing-cta-btn"
              onClick={handleStartClick}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm active:scale-[0.98]"
            >
              <span>Start 7-Day Free Trial</span>
              <ArrowRight className="w-4 h-4 text-zinc-950" />
            </button>

            <p className="text-center text-xs text-zinc-400 mt-3 font-mono">
              1-click instant cancellation in Settings • Export anytime
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
