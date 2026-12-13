import React, { useState } from 'react';
import {
  FileCheck,
  ArrowRight,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Upload,
  FileText,
  Sparkles,
  HelpCircle,
  Eye,
  Lock,
  Search,
} from 'lucide-react';

interface ContractTermsSectionProps {
  onActionClick: () => void;
}

export const ContractTermsSection: React.FC<ContractTermsSectionProps> = ({ onActionClick }) => {
  const [activeTab, setActiveTab] = useState<'flags' | 'clauses' | 'questions'>('flags');

  return (
    <section
      id="features-contract-checker"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#090a0d] relative overflow-hidden"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              04 / CONTRACT & TERMS CHECKER
            </span>

            <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.4rem)] font-semibold tracking-tight text-white leading-tight">
              Know What You're Signing.
            </h2>

            <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed">
              Upload a brand deal contract and quickly understand the important terms before you accept it. Spot hidden traps, vague deliverables, and unfair usage rights in seconds.
            </p>

            {/* Checklist of what it checks */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-zinc-300">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>Deliverables & Deadlines</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>Payment Terms & Net 30/60</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <span>Whitelisting & Ad Rights</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <span>Exclusivity & Lock-ins</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                <span>Contradictions & Red Flags</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0" />
                <span>Ready-to-ask Brand Questions</span>
              </div>
            </div>

            {/* CTA affordance */}
            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                id="check-contract-cta"
                onClick={onActionClick}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-100 bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.1] hover:border-white/[0.2] transition-colors"
              >
                <span>Check contract terms</span>
                <ArrowRight className="w-4 h-4 text-zinc-400" />
              </button>

              <span className="text-[11px] font-mono text-zinc-500">
                Supports PDF up to 20 MB or pasted text
              </span>
            </div>

            {/* Mandatory Non-Legal Disclaimer */}
            <p className="mt-4 text-[11px] text-zinc-500 flex items-start gap-1.5 leading-relaxed">
              <Shield className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
              <span>
                Informational extraction only — not legal advice. Absence of a flag does not mean a contract is safe; review original clauses side-by-side or consult legal counsel.
              </span>
            </p>
          </div>

          {/* Right Product UI Card (Realistic interactive mockup of Contract & Terms Checker) */}
          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-xl bg-[#0d0f15] border border-white/[0.08] shadow-2xl shadow-black/60 overflow-hidden">
              {/* Card Window Top Header */}
              <div className="px-5 py-3.5 bg-[#090b10] border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                  <span className="text-xs font-mono text-zinc-300 ml-2 font-medium">
                    Terms Checker · GlowBotanics_Agreement_v2.pdf
                  </span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800/80 text-zinc-400 border border-white/[0.05]">
                  2.4 MB · 4 pages
                </span>
              </div>

              {/* Summary Score Bar */}
              <div className="p-5 sm:p-6 border-b border-white/[0.06] bg-[#0f1118]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <FileCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-sm font-semibold text-white">Clause Review Summary</span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          High Confidence
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          2 Items to Clarify
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Brand deal value: <span className="text-zinc-200 font-mono">₹45,000</span> · Net 45 Days · 90-day Organic License
                      </p>
                    </div>
                  </div>

                  {/* Tab Selector */}
                  <div className="flex items-center bg-zinc-900/90 rounded-lg p-1 border border-white/[0.06]">
                    <button
                      onClick={() => setActiveTab('flags')}
                      className={`px-2.5 py-1 text-xs rounded font-medium transition-all ${
                        activeTab === 'flags'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Red Flags (2)
                    </button>
                    <button
                      onClick={() => setActiveTab('clauses')}
                      className={`px-2.5 py-1 text-xs rounded font-medium transition-all ${
                        activeTab === 'clauses'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Key Terms
                    </button>
                    <button
                      onClick={() => setActiveTab('questions')}
                      className={`px-2.5 py-1 text-xs rounded font-medium transition-all ${
                        activeTab === 'questions'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Questions (3)
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Mockup Body */}
              <div className="p-5 sm:p-6 space-y-3.5 bg-[#0b0c11]">
                {activeTab === 'flags' && (
                  <>
                    {/* Flag 1: Ad Whitelisting clause */}
                    <div className="p-4 rounded-lg bg-rose-950/20 border border-rose-500/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-rose-200">
                                Uncapped Paid Whitelisting Rights
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300">
                                Section 3
                              </span>
                            </div>
                            <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                              Clause grants brand access to run Meta Partnership Ads worldwide for 60 days with no additional amplification budget or creator compensation.
                            </p>
                            <div className="mt-2.5 text-[11px] font-mono text-zinc-300 bg-zinc-950/80 p-2.5 rounded border border-white/[0.08]">
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">Original Clause</span>
                              "Brand may whitelist Influencer's profile for Meta Partnership Ads and Spark Ads for a period of 60 days worldwide."
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Flag 2: Timeline contradiction */}
                    <div className="p-4 rounded-lg bg-amber-950/20 border border-amber-500/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-amber-200">
                                Conflicting Posting Dates
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
                                Clause 1 vs Clause 4
                              </span>
                            </div>
                            <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">
                              Section 1 states live posting on Oct 25, 2026, while Section 4 references Oct 22, 2026. Clarify with brand prior to signature.
                            </p>
                            <div className="mt-2.5 text-[11px] font-mono text-zinc-300 bg-zinc-950/80 p-2.5 rounded border border-white/[0.08]">
                              <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-0.5">Original Excerpts</span>
                              "Approved content must be published on Oct 25..." vs "Final content posting is scheduled for Oct 22..."
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'clauses' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                      <div className="text-[11px] font-mono text-zinc-400 uppercase">Deliverables</div>
                      <div className="text-xs font-semibold text-white mt-1">2 Reels + 3 Story Frames</div>
                      <p className="text-[11px] text-zinc-400 mt-1">Draft deadline Oct 15 · 2 revision rounds</p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                      <div className="text-[11px] font-mono text-zinc-400 uppercase">Payment Terms</div>
                      <div className="text-xs font-semibold text-white mt-1">₹45,000 · Net 45 Days</div>
                      <p className="text-[11px] text-zinc-400 mt-1">Post-publication GST invoice required</p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                      <div className="text-[11px] font-mono text-zinc-400 uppercase">Usage Period</div>
                      <div className="text-xs font-semibold text-white mt-1">90 Days Organic Reposting</div>
                      <p className="text-[11px] text-zinc-400 mt-1">Brand social handles only · No TV/Print</p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                      <div className="text-[11px] font-mono text-zinc-400 uppercase">Exclusivity</div>
                      <div className="text-xs font-semibold text-white mt-1">60 Days Total (30 Before / 30 After)</div>
                      <p className="text-[11px] text-zinc-400 mt-1">Organic skincare competitors only</p>
                    </div>
                  </div>
                )}

                {activeTab === 'questions' && (
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] text-xs">
                      <span className="font-mono text-emerald-400 font-semibold mr-1.5">Q1:</span>
                      <span className="text-zinc-200">
                        "Could we clarify the posting date between Clause 1 (Oct 25) and Clause 4 (Oct 22)?"
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] text-xs">
                      <span className="font-mono text-emerald-400 font-semibold mr-1.5">Q2:</span>
                      <span className="text-zinc-200">
                        "For Meta ad whitelisting, our standard package caps paid usage at 30 days. Can we align on that?"
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] text-xs">
                      <span className="font-mono text-emerald-400 font-semibold mr-1.5">Q3:</span>
                      <span className="text-zinc-200">
                        "Is Net 30 payment possible instead of Net 45 upon delivery of verified live links?"
                      </span>
                    </div>
                  </div>
                )}

                {/* Bottom upload / extraction callout */}
                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Extracted 1,420 words across 7 clauses</span>
                  </div>
                  <span className="text-emerald-400 font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Extraction complete
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
