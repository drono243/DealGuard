import React from 'react';
import { ArrowRight, Clock, AlertTriangle, CheckCircle, FileText } from 'lucide-react';

interface PaymentDashboardProps {
  onActionClick: () => void;
}

export const PaymentDashboard: React.FC<PaymentDashboardProps> = ({ onActionClick }) => {
  return (
    <section
      id="features-payments"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              01 / PAYMENTS
            </span>

            <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.4rem)] font-semibold tracking-tight text-white leading-tight">
              Know exactly who still owes you.
            </h2>

            <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed">
              Stop searching old emails and DMs to remember whether a brand paid. DealGuard keeps every deal, invoice and payment deadline visible.
            </p>

            <div className="mt-6 flex flex-col space-y-2.5 text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>Clear overdue visibility calculated from your agreed due dates</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                <span>Polite invoice nudge drafts ready to copy—brands pay you directly</span>
              </div>
            </div>

            {/* Fixed Issue 12: Secondary CTA with clear button affordance */}
            <div className="mt-8">
              <button
                id="track-payments-cta"
                onClick={onActionClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-200 bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.1] hover:border-white/[0.2] transition-colors"
              >
                <span>Track payments</span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
          </div>

          {/* Right Product UI Card */}
          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] p-5 sm:p-7 shadow-xl shadow-black/50">
              {/* Header metrics card */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-white/[0.06] gap-4">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    Outstanding Receivable
                  </div>
                  <div className="text-3xl font-semibold text-white font-mono mt-1">
                    ₹28,400 <span className="text-sm font-normal text-zinc-400 font-sans">outstanding</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono font-medium">
                    2 invoices overdue
                  </span>
                </div>
              </div>

              {/* Status Breakdown Grid */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>2 overdue</span>
                  </div>
                  <div className="text-lg font-semibold font-mono text-zinc-100 mt-1">
                    ₹16,500
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">Needs follow-up</div>
                </div>

                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5 text-xs text-blue-300 font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    <span>1 due this week</span>
                  </div>
                  <div className="text-lg font-semibold font-mono text-zinc-100 mt-1">
                    ₹8,500
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">Due in 7 days</div>
                </div>

                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>4 paid this month</span>
                  </div>
                  <div className="text-lg font-semibold font-mono text-zinc-100 mt-1">
                    ₹42,000
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">Marked paid by creator</div>
                </div>
              </div>

              {/* Mini Itemised Queue */}
              <div className="space-y-2">
                <div className="p-3 rounded-lg bg-zinc-900/40 border border-white/[0.04] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded bg-amber-500/10 text-amber-400 flex items-center justify-center font-mono font-medium text-[11px]">
                      NS
                    </div>
                    <div>
                      <div className="font-medium text-zinc-200">NovaSkin • 2 Reels</div>
                      <div className="text-[11px] text-zinc-400">Due Sep 18 (8 days overdue)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-zinc-100">₹12,000</div>
                    <span className="text-[10px] text-amber-400">Prepare reminder draft</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-zinc-900/40 border border-white/[0.04] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded bg-zinc-800 text-zinc-300 flex items-center justify-center font-mono font-medium text-[11px]">
                      CF
                    </div>
                    <div>
                      <div className="font-medium text-zinc-200">CreatorFuel • 1 Reel</div>
                      <div className="text-[11px] text-zinc-400">Due Sep 29 (Due in 7 days)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-zinc-100">₹8,500</div>
                    <span className="text-xs text-zinc-400">Scheduled alert</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
