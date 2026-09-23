import React, { useState } from 'react';
import { ArrowRight, Bell, ShieldAlert, Calendar, Radio, Check } from 'lucide-react';

interface UsageDashboardProps {
  onActionClick: () => void;
}

export const UsageDashboard: React.FC<UsageDashboardProps> = ({ onActionClick }) => {
  const [reminderSet, setReminderSet] = useState(false);

  return (
    <section
      id="features-usage"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#0c0d12] relative overflow-hidden"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Product UI Card (Visual distinction: focus on contract terms, timeline visualizer, calendar & extension options) */}
          <div className="lg:col-span-7">
            <div className="rounded-xl bg-[#11131a] border border-white/[0.09] p-6 sm:p-8 shadow-2xl relative">
              {/* Top Card Badge */}
              <div className="flex items-center justify-between pb-5 mb-5 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-300 font-medium">
                    Usage ending soon
                  </span>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                  License #DL-8821
                </span>
              </div>

              {/* Central Featured Usage Alert */}
              <div className="p-5 rounded-lg bg-zinc-900/70 border border-amber-500/20 mb-5 relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {/* Fixed Issue 8: h3 following section h2 without skipping levels */}
                      <h3 className="text-base font-semibold text-white">NovaSkin</h3>
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 font-medium border border-amber-500/20">
                        Paid advertising
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Meta Ads Whitelisting & Brand Account Amplification
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-xs font-mono text-amber-400 font-semibold block">
                      Expires in 12 days
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono">
                      End date: Oct 04, 2026
                    </span>
                  </div>
                </div>

                {/* Progress bar timeline */}
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-zinc-400 font-mono mb-1.5">
                    <span>Campaign start (Jul 04)</span>
                    <span>78 of 90 days elapsed</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-zinc-500 to-amber-500 rounded-full w-[87%]" />
                  </div>
                </div>
              </div>

              {/* Action trigger row */}
              <div className="p-4 rounded-lg bg-zinc-900/30 border border-white/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium text-zinc-200">
                    Usage Rights Extension Proposal
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Estimated renewal fee for additional 30 days: ₹6,000 – ₹8,000
                  </div>
                </div>

                <button
                  id="set-reminder-interactive-btn"
                  onClick={() => setReminderSet(!reminderSet)}
                  className={`px-3.5 py-2 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                    reminderSet
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-white border border-white/[0.08]'
                  }`}
                >
                  {reminderSet ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Reminder active</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Set reminder →</span>
                    </>
                  )}
                </button>
              </div>

              {/* Exclusivity note */}
              <div className="mt-4 flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
                <Radio className="w-3.5 h-3.5 text-zinc-400" />
                <span>Skincare category exclusivity also concludes on Oct 04</span>
              </div>
            </div>
          </div>

          {/* Right Text / Editorial */}
          <div className="lg:col-span-5">
            <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
              02 / USAGE RIGHTS
            </span>

            <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.4rem)] font-semibold tracking-tight text-white leading-tight">
              Know when a brand's usage ends.
            </h2>

            <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed">
              A brand's permission to use your content doesn't have to disappear into an old contract. DealGuard reminds you before usage periods expire.
            </p>

            <div className="mt-6 space-y-3 text-xs text-zinc-400">
              <div className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                <span>
                  Never let brands secretly run paid ads on your videos long after the licensed 30 or 60 days ended.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 mt-1.5 shrink-0" />
                <span>
                  Open warm renewal conversations to charge an extra 30–50% usage extension fee before the window shuts.
                </span>
              </div>
            </div>

            {/* Fixed Issue 12: Secondary CTA with clear button affordance */}
            <div className="mt-8">
              <button
                id="usage-rights-cta"
                onClick={onActionClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-200 bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.1] hover:border-white/[0.2] transition-colors"
              >
                <span>Protect your rights</span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
