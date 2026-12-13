import React, { useState } from 'react';
import { ArrowRight, Clock, MessageSquare, AlertCircle, Sparkles, CheckCircle2, ChevronRight, ArrowDown } from 'lucide-react';

interface FollowUpDashboardProps {
  onActionClick: () => void;
}

export const FollowUpDashboard: React.FC<FollowUpDashboardProps> = ({ onActionClick }) => {
  const [activeAction, setActiveAction] = useState<string | null>(null);

  const followUpRows = [
    {
      brand: 'NovaSkin',
      lastContact: '6 days ago',
      status: 'Waiting for brand',
      statusVariant: 'warning' as const,
      action: 'Follow up today →',
      actionUrgent: true,
      category: '2 Reels agreement in review',
    },
    {
      brand: 'CreatorFuel',
      lastContact: '2 days ago',
      status: 'Negotiating',
      statusVariant: 'neutral' as const,
      action: 'Follow up tomorrow →',
      actionUrgent: false,
      category: 'Deliverable rate check',
    },
    {
      brand: 'UrbanCase',
      lastContact: '11 days ago',
      status: 'No response',
      statusVariant: 'danger' as const,
      action: 'Follow up now →',
      actionUrgent: true,
      category: 'Q4 product launch pitch',
    },
    {
      brand: 'FitForm',
      lastContact: '1 day ago',
      status: 'Interested',
      statusVariant: 'success' as const,
      action: 'Waiting →',
      actionUrgent: false,
      category: 'Inbound brand lead',
    },
  ];

  return (
    <section
      id="features-followups"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              03 / FOLLOW-UPS
            </span>

            <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.4rem)] font-semibold tracking-tight text-white leading-tight">
              Don't let good brand deals go cold.
            </h2>

            <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed">
              Deal conversations disappear into DMs and inboxes. DealGuard keeps track of who needs a reply, when to follow up, and which opportunities are going quiet.
            </p>

            {/* Three Compact Explanation Points - Fixed Issue 11: increased vertical spacing */}
            <div className="mt-8 space-y-7 pt-6 border-t border-white/[0.06]">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Know who needs a reply
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  See conversations that have gone quiet.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Never forget a follow-up
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  Set a simple date for your next check-in.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Keep opportunities visible
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  See active conversations before they disappear into your inbox.
                </p>
              </div>
            </div>

            {/* Fixed Issue 12: Secondary CTA with clear button affordance */}
            <div className="mt-8">
              <button
                id="followups-cta"
                onClick={onActionClick}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-200 bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.1] hover:border-white/[0.2] transition-colors"
              >
                <span>Track conversations</span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
          </div>

          {/* Right Product Visual: Realistic Interface Card */}
          <div className="lg:col-span-7 order-1 lg:order-2 space-y-4">
            <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] p-5 sm:p-7 shadow-xl shadow-black/50">
              {/* Card Header */}
              <div className="flex items-center justify-between pb-5 mb-5 border-b border-white/[0.06]">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    FOLLOW-UPS
                  </div>
                  <div className="text-base sm:text-lg font-medium text-white mt-0.5">
                    4 conversations need attention
                  </div>
                </div>

                <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-zinc-900 border border-white/[0.06] text-zinc-300">
                  Pipeline Status
                </span>
              </div>

              {/* 4 Conversation Rows */}
              <div className="space-y-3">
                {followUpRows.map((row) => (
                  <div
                    key={row.brand}
                    className="p-3.5 rounded-lg bg-zinc-900/40 border border-white/[0.05] hover:border-white/[0.1] transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      {/* Brand & Last Contact */}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-100">
                            {row.brand}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                              row.statusVariant === 'danger'
                                ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                                : row.statusVariant === 'warning'
                                ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                : row.statusVariant === 'success'
                                ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                                : 'bg-zinc-800 text-zinc-300 border border-white/[0.08]'
                            }`}
                          >
                            {row.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                          Last contact: <span className="text-zinc-300">{row.lastContact}</span> • {row.category}
                        </div>
                      </div>

                      {/* Action trigger */}
                      <div className="sm:text-right">
                        <button
                          onClick={() => setActiveAction(row.brand)}
                          className={`text-xs font-mono font-medium px-2.5 py-1 rounded transition-colors inline-flex items-center gap-1 ${
                            row.actionUrgent
                              ? 'text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20'
                              : 'text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-white/[0.06]'
                          }`}
                        >
                          <span>{row.action}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Small Insight Card */}
            <div className="rounded-xl bg-[#10131b] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                    4 opportunities
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-base sm:text-lg font-semibold font-mono text-zinc-100">
                    ₹32,400 potential deal value
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Based on active conversations you're currently tracking.
                </p>
              </div>

              <div className="text-[10px] font-mono text-zinc-400 bg-zinc-900/90 px-2 py-1 rounded border border-white/[0.05] shrink-0">
                Sample simulation
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Visual Transition connecting the three solutions */}
        <div className="mt-20 pt-12 border-t border-white/[0.06]">
          <div className="text-center max-w-xl mx-auto mb-8">
            <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
              The Complete Lifecycle
            </span>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              How DealGuard protects your business from first DM to final license expiration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Step 1 */}
            <div className="p-4 rounded-lg bg-[#0e1017] border border-white/[0.06] flex flex-col items-start justify-between">
              <div>
                <div className="text-xs font-mono font-bold text-zinc-300 tracking-wider">
                  GET THE DEAL
                </div>
                <div className="py-2 text-zinc-400">
                  <ArrowDown className="w-3.5 h-3.5" />
                </div>
                <div className="text-sm font-medium text-zinc-100">
                  Follow up with brands
                </div>
              </div>
              <div className="mt-3 text-[11px] text-zinc-400">
                Prevent negotiations from stalling in the inbox
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-4 rounded-lg bg-[#0e1017] border border-white/[0.06] flex flex-col items-start justify-between">
              <div>
                <div className="text-xs font-mono font-bold text-zinc-300 tracking-wider">
                  MANAGE THE DEAL
                </div>
                <div className="py-2 text-zinc-400">
                  <ArrowDown className="w-3.5 h-3.5" />
                </div>
                <div className="text-sm font-medium text-zinc-100">
                  Track payments
                </div>
              </div>
              <div className="mt-3 text-[11px] text-zinc-400">
                Keep unpaid invoices visible and ready to nudge
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-4 rounded-lg bg-[#0e1017] border border-white/[0.06] flex flex-col items-start justify-between">
              <div>
                <div className="text-xs font-mono font-bold text-zinc-300 tracking-wider">
                  PROTECT THE DEAL
                </div>
                <div className="py-2 text-zinc-400">
                  <ArrowDown className="w-3.5 h-3.5" />
                </div>
                <div className="text-sm font-medium text-zinc-100">
                  Track usage rights
                </div>
              </div>
              <div className="mt-3 text-[11px] text-zinc-400">
                Monitor ad licenses, exclusivity, and renewal fees
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
