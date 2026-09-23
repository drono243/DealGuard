import React from 'react';
import { ArrowRight } from 'lucide-react';

interface CTAProps {
  onStartFree: () => void;
}

export const CTA: React.FC<CTAProps> = ({ onStartFree }) => {
  return (
    <section
      id="final-cta"
      className="py-20 sm:py-24 border-t border-white/[0.06] bg-[#090a0d] relative overflow-hidden text-center"
    >
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,rgba(234,88,12,0.05),transparent_70%)]" />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 relative z-10">
        <h2 className="text-[clamp(2.2rem,4.5vw,3.4rem)] font-semibold tracking-tight text-white leading-tight">
          You got the deal. Don't lose track of what comes after.
        </h2>

        {/* Fixed Issue 10: Standardized primary CTA button dimensions and style */}
        <div className="mt-8 flex flex-col items-center justify-center">
          <button
            id="final-start-free-btn"
            onClick={onStartFree}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-colors shadow-sm active:scale-[0.98]"
          >
            <span>Start Free</span>
            <ArrowRight className="w-4 h-4 text-zinc-950" />
          </button>

          <p className="mt-3.5 text-xs text-zinc-400 font-mono">
            ₹399/month after your free trial
          </p>
        </div>
      </div>
    </section>
  );
};
