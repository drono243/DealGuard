import React from 'react';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { HeroDashboard } from './HeroDashboard';

interface HeroProps {
  onOpenStartFree: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenStartFree }) => {
  return (
    <section
      id="hero-section"
      className="relative pt-28 pb-16 sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24 bg-[var(--bg-page)]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Hero Editorial Copy */}
          <div className="lg:col-span-6 flex flex-col items-start text-left">
            <div
              id="hero-eyebrow"
              className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[13px] font-medium text-[var(--accent)] mb-5"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>For creators who already get brand deals</span>
            </div>

            <h1
              id="hero-headline"
              className="text-[clamp(2.25rem,4.5vw,3rem)] font-semibold tracking-[-0.02em] leading-[1.12] text-[var(--text-primary)]"
            >
              Stop losing money after you land the deal.
            </h1>

            <p
              id="hero-subheadline"
              className="mt-5 text-[16px] leading-[1.6] text-[var(--text-secondary)] max-w-xl"
            >
              DealGuard keeps your brand payments, deadlines and content usage rights in one place — so nothing quietly slips through the cracks.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto">
              <button
                id="hero-primary-cta"
                onClick={onOpenStartFree}
                className="dg-btn dg-btn-primary px-6"
              >
                <span>Start Free</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] sm:pl-2">
                <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>7-day trial · No card or auto-charge</span>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-[var(--border)] w-full grid grid-cols-1 sm:grid-cols-3 gap-5 text-left">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Smart deal import
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  Pre-fill from PDFs or briefs
                </div>
              </div>
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  License watch
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  Expiries &amp; ad usage
                </div>
              </div>
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Full data control
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  CSV / JSON export anytime
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual Dashboard */}
          <div className="lg:col-span-6 w-full">
            <HeroDashboard />
          </div>
        </div>
      </div>
    </section>
  );
};
