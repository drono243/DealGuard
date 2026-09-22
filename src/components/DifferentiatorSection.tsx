import React from 'react';
import { DollarSign, Shield, Bell } from 'lucide-react';

export const DifferentiatorSection: React.FC = () => {
  return (
    <section
      id="differentiator"
      className="py-20 sm:py-28 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
          The Difference
        </span>

        <h2 className="mt-3 text-[clamp(2rem,3.8vw,2.8rem)] font-semibold tracking-tight text-white leading-tight">
          Not another content planner.
        </h2>

        <p className="mt-5 text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed">
          DealGuard isn't here to tell you what to post. It's built for the part of being a creator that happens after someone says, <span className="text-zinc-200">“Let's work together.”</span>
        </p>

        {/* Three simple statements */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="p-6 rounded-xl bg-[#0e1017] border border-white/[0.07] hover:border-white/[0.12] transition-colors">
            <div className="w-8 h-8 rounded-lg bg-zinc-800/80 border border-white/[0.08] flex items-center justify-center text-zinc-300 mb-4">
              <DollarSign className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Track the money.
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Every outstanding rupee accounted for. Due dates calculated down to the day without manual guesswork.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#0e1017] border border-white/[0.07] hover:border-white/[0.12] transition-colors">
            <div className="w-8 h-8 rounded-lg bg-zinc-800/80 border border-white/[0.08] flex items-center justify-center text-zinc-300 mb-4">
              <Shield className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Track the rights.
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Never let brands keep running paid campaigns with your likeness after the license term expires.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-[#0e1017] border border-white/[0.07] hover:border-white/[0.12] transition-colors">
            <div className="w-8 h-8 rounded-lg bg-zinc-800/80 border border-white/[0.08] flex items-center justify-center text-zinc-300 mb-4">
              <Bell className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Never forget the follow-up.
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Polite, professional nudges ready when invoices go unpaid or renewal opportunities emerge.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
