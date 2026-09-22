import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { HeroDashboard } from './HeroDashboard';

interface HeroProps {
  onOpenStartFree: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenStartFree }) => {
  return (
    <section
      id="hero-section"
      className="relative pt-28 pb-16 sm:pt-36 sm:pb-24 lg:pt-40 lg:pb-28 overflow-hidden"
    >
      {/* Subtle background ambient grain / grid border accents */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(234,88,12,0.06),rgba(9,10,13,0))]" />
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Hero Editorial Copy */}
          <div className="lg:col-span-6 flex flex-col items-start text-left">
            {/* Eyebrow */}
            <div
              id="hero-eyebrow"
              className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] font-mono tracking-wider uppercase text-zinc-400 mb-5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500/80" />
              <span>For creators who already get brand deals</span>
            </div>

            {/* Main Headline */}
            <h1
              id="hero-headline"
              className="text-[clamp(2.1rem,4.5vw,3.6rem)] font-semibold tracking-tight leading-[1.08] text-white"
            >
              Stop losing money after you land the deal.
            </h1>

            {/* Subheadline */}
            <p
              id="hero-subheadline"
              className="mt-5 text-[clamp(1rem,1.4vw,1.15rem)] leading-relaxed text-zinc-400 max-w-xl font-normal"
            >
              DealGuard keeps your brand payments, deadlines and content usage rights in one place — so nothing quietly slips through the cracks.
            </p>

            {/* CTA Group */}
            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto">
              <button
                id="hero-primary-cta"
                onClick={onOpenStartFree}
                className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-all duration-150 shadow-md shadow-white/5 active:scale-[0.98]"
              >
                <span>Start Free</span>
                <ArrowRight className="w-4 h-4 text-zinc-900 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <div className="flex items-center gap-1.5 text-xs text-zinc-400 sm:pl-2">
                <Check className="w-3.5 h-3.5 text-zinc-400" />
                <span>No credit card required</span>
              </div>
            </div>

            {/* Trust highlights without fake metrics */}
            <div className="mt-10 pt-6 border-t border-white/[0.06] w-full grid grid-cols-3 gap-4 text-left">
              <div>
                <div className="text-xs font-mono text-zinc-300 font-medium">Auto-Calculated</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Net 15/30/60 due dates</div>
              </div>
              <div>
                <div className="text-xs font-mono text-zinc-300 font-medium">License Watch</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Expiries & ad usage</div>
              </div>
              <div>
                <div className="text-xs font-mono text-zinc-300 font-medium">Export Ready</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">Tax & accountant logs</div>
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
