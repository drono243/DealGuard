import React from 'react';
import { Check, ArrowRight, Shield } from 'lucide-react';

interface PricingProps {
  onStartFree: () => void;
}

export const Pricing: React.FC<PricingProps> = ({ onStartFree }) => {
  const features = [
    'Unlimited deals',
    'Payment reminders',
    'Usage-rights reminders',
    'Deal dashboard',
    'Email reminders',
    'Export your data',
  ];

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
          One single plan with everything included. Less than the cost of a single forgotten follow-up.
        </p>

        {/* Single Primary Plan Card */}
        <div className="mt-12 max-w-md mx-auto rounded-xl bg-[#0f1118] border border-white/[0.1] p-7 sm:p-9 text-left relative shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-white tracking-tight">
              Creator
            </h3>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-zinc-800 border border-white/[0.08] text-zinc-300">
              Full Access
            </span>
          </div>

          <div className="mt-5 flex items-baseline gap-2">
            <span className="text-4xl sm:text-5xl font-semibold text-white font-mono tracking-tight">
              ₹399
            </span>
            <span className="text-sm text-zinc-400 font-mono">/ month</span>
          </div>

          <p className="mt-2 text-xs text-amber-300/90 font-mono">
            7-day free trial • Then ₹399/month automatically billed
          </p>

          <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-normal">
            Everything you need to keep brand deals organized.
          </p>

          <div className="mt-8 pt-6 border-t border-white/[0.06] space-y-3">
            {features.map((feature) => (
              <div key={feature} className="flex items-center gap-3 text-xs sm:text-sm text-zinc-300">
                <Check className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>

          {/* Fixed Issue 10: Standardized primary CTA button dimensions and style */}
          <div className="mt-8">
            <button
              id="pricing-cta-btn"
              onClick={onStartFree}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm active:scale-[0.98]"
            >
              <span>Start Free</span>
              <ArrowRight className="w-4 h-4 text-zinc-950" />
            </button>

            <p className="text-center text-xs text-zinc-400 mt-3 font-mono">
              Cancel anytime.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
