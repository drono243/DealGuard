import React from 'react';
import { ArrowRight } from 'lucide-react';

interface CTAProps {
  onStartFree: () => void;
}

export const CTA: React.FC<CTAProps> = ({ onStartFree }) => {
  return (
    <section
      id="final-cta"
      className="py-20 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative text-center"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 relative z-10">
        <h2 className="text-[clamp(2rem,4vw,3rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.15]">
          You got the deal. Don't lose track of what comes after.
        </h2>

        <div className="mt-8 flex flex-col items-center justify-center">
          <button
            id="final-start-free-btn"
            onClick={onStartFree}
            className="dg-btn dg-btn-primary px-6"
          >
            <span>Start Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="mt-3.5 text-[13px] text-[var(--text-muted)] tabular-nums">
            ₹399/month after your free trial
          </p>
        </div>
      </div>
    </section>
  );
};
