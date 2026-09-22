import React, { useState } from 'react';
import { AlertCircle, Clock, CheckCircle2, ChevronRight, Bell, Sparkles } from 'lucide-react';

export const HeroDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'payments' | 'usage'>('payments');
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  return (
    <div
      id="hero-dashboard-container"
      className="w-full rounded-xl bg-[#0d0f14] border border-white/[0.08] shadow-2xl shadow-black/80 overflow-hidden transition-all duration-300 hover:border-white/[0.14] animate-subtle-float"
    >
      {/* Top Application Bar */}
      <div className="px-4 py-2.5 bg-[#0a0c10] border-b border-white/[0.06] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-800 border border-white/[0.06]" />
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-800 border border-white/[0.06]" />
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-800 border border-white/[0.06]" />
          </div>
          <span className="text-zinc-600 font-mono text-[11px] ml-2 select-none">dealguard.app/vault</span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-zinc-300 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Sync
          </span>
        </div>
      </div>

      {/* Mini Controls & Segmented Tab Switcher */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-white/[0.06]">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Deal Tracker
            </div>
            <div className="text-sm font-medium text-zinc-200 mt-0.5">
              Current Campaign Roster
            </div>
          </div>

          <div className="inline-flex p-0.5 rounded-md bg-zinc-900/90 border border-white/[0.06] text-xs">
            <button
              onClick={() => setActiveTab('payments')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                activeTab === 'payments'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Money to Collect
            </button>
            <button
              onClick={() => setActiveTab('usage')}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                activeTab === 'usage'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Usage Rights (3)
            </button>
          </div>
        </div>

        {/* Dynamic Viewport: Side-by-side on tablet/desktop, tabbed or stacked */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Panel 1: MONEY TO COLLECT */}
          <div
            className={`lg:col-span-7 flex flex-col ${
              activeTab === 'payments' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="p-3.5 rounded-lg bg-zinc-900/50 border border-white/[0.05] mb-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Money to Collect
                </span>
                <span className="text-[11px] text-zinc-400 font-mono">3 active invoices</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-white font-mono">
                  ₹28,400
                </span>
                <span className="text-xs text-amber-400/90 font-medium">
                  • 1 urgent follow-up
                </span>
              </div>
            </div>

            {/* Deal Rows */}
            <div className="space-y-2">
              {/* Row 1: NovaSkin */}
              <div
                onMouseEnter={() => setHoveredRow('novaskin')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3 rounded-lg border transition-all duration-150 ${
                  hoveredRow === 'novaskin'
                    ? 'bg-zinc-800/60 border-amber-500/30'
                    : 'bg-zinc-900/30 border-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-100">NovaSkin</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 font-medium border border-amber-500/20">
                        8 days overdue
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Due Sep 18 • Instagram Reel
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-white font-mono">
                      ₹12,000
                    </span>
                    <div className="text-[10px] text-zinc-500 font-mono">Reminded 2d ago</div>
                  </div>
                </div>
              </div>

              {/* Row 2: CreatorFuel */}
              <div
                onMouseEnter={() => setHoveredRow('creatorfuel')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3 rounded-lg border transition-all duration-150 ${
                  hoveredRow === 'creatorfuel'
                    ? 'bg-zinc-800/60 border-zinc-600/40'
                    : 'bg-zinc-900/30 border-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-100">CreatorFuel</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-medium border border-white/[0.08]">
                        Due in 7 days
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Due Sep 29 • Sponsored Segment
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-white font-mono">
                      ₹8,500
                    </span>
                    <div className="text-[10px] text-zinc-500 font-mono">Net 15 terms</div>
                  </div>
                </div>
              </div>

              {/* Row 3: UrbanCase */}
              <div
                onMouseEnter={() => setHoveredRow('urbancase')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3 rounded-lg border transition-all duration-150 ${
                  hoveredRow === 'urbancase'
                    ? 'bg-zinc-800/60 border-zinc-600/40'
                    : 'bg-zinc-900/30 border-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-100">UrbanCase</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 font-medium border border-blue-500/20">
                        Invoice sent
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Due Oct 04 • UGC Reel Pack
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-white font-mono">
                      ₹7,900
                    </span>
                    <div className="text-[10px] text-zinc-500 font-mono">PDF dispatched</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Panel 2: USAGE RIGHTS */}
          <div
            className={`lg:col-span-5 flex flex-col ${
              activeTab === 'usage' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="p-3.5 rounded-lg bg-zinc-900/50 border border-white/[0.05] mb-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Usage Rights
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-medium">
                  Review Needed
                </span>
              </div>
              <div className="mt-1">
                <span className="text-base sm:text-lg font-medium tracking-tight text-white">
                  3 deals need attention
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Ad licenses nearing contractual expiration
                </p>
              </div>
            </div>

            {/* Usage items */}
            <div className="space-y-2">
              <div className="p-3 rounded-lg bg-zinc-900/30 border border-white/[0.05] hover:border-white/[0.1] transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">NovaSkin</div>
                    <div className="text-xs text-amber-300/90 font-medium mt-0.5">
                      Paid ads
                    </div>
                  </div>
                  <span className="text-xs text-zinc-300 font-mono px-2 py-0.5 rounded bg-zinc-800/80 border border-white/[0.06]">
                    Expires Oct 04
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-zinc-900/30 border border-white/[0.05] hover:border-white/[0.1] transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">CreatorFuel</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Organic usage
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono px-2 py-0.5 rounded bg-zinc-800/60 border border-white/[0.04]">
                    Expires Nov 12
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-zinc-900/30 border border-white/[0.05] hover:border-white/[0.1] transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-medium text-zinc-200">UrbanCase</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Paid + organic
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400 font-mono px-2 py-0.5 rounded bg-zinc-800/60 border border-white/[0.04]">
                    Expires Dec 02
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info bar */}
        <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/70" />
            <span>Automatic follow-up templates ready</span>
          </div>
          <span className="font-mono text-zinc-400">Zero spreadsheeting</span>
        </div>
      </div>
    </div>
  );
};
