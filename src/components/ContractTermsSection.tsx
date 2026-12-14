import React, { useState } from 'react';
import {
  FileCheck,
  ArrowRight,
  Shield,
  AlertTriangle,
  CheckCircle2,
  FileText,
  HelpCircle,
} from 'lucide-react';

interface ContractTermsSectionProps {
  onActionClick: () => void;
}

export const ContractTermsSection: React.FC<ContractTermsSectionProps> = ({ onActionClick }) => {
  const [activeTab, setActiveTab] = useState<'flags' | 'clauses' | 'questions'>('flags');

  const checkItems = [
    { label: 'Deliverables & deadlines', tone: 'success' as const },
    { label: 'Payment terms & Net 30/60', tone: 'success' as const },
    { label: 'Whitelisting & ad rights', tone: 'warning' as const },
    { label: 'Exclusivity & lock-ins', tone: 'warning' as const },
    { label: 'Contradictions & red flags', tone: 'danger' as const },
    { label: 'Ready-to-ask brand questions', tone: 'neutral' as const },
  ];

  return (
    <section
      id="features-contract-checker"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative overflow-hidden"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              Contract &amp; terms checker
            </span>

            <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
              Know what you're signing.
            </h2>

            <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] leading-[1.6]">
              Upload a brand deal contract and quickly understand the important terms before you accept it. Spot hidden traps, vague deliverables, and unfair usage rights in seconds.
            </p>

            {/* Checklist */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] text-[var(--text-secondary)]">
              {checkItems.map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  {item.tone === 'danger' ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--danger-text)] shrink-0" />
                  ) : item.tone === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--warning-text)] shrink-0" />
                  ) : item.tone === 'neutral' ? (
                    <HelpCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0" />
                  )}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>

            {/* CTA */}
            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                id="check-contract-cta"
                onClick={onActionClick}
                className="dg-btn dg-btn-secondary"
              >
                <span>Check contract terms</span>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>

              <span className="text-[12px] text-[var(--text-muted)]">
                Supports PDF up to 20 MB or pasted text
              </span>
            </div>

            {/* Mandatory Non-Legal Disclaimer */}
            <p className="mt-4 text-[12px] text-[var(--text-muted)] flex items-start gap-2 leading-relaxed">
              <Shield className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>
                Informational extraction only — not legal advice. Absence of a flag does not mean a contract is safe; review original clauses side-by-side or consult legal counsel.
              </span>
            </p>
          </div>

          {/* Right Product UI Card */}
          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="dg-card overflow-hidden">
              {/* Header Bar */}
              <div className="px-5 py-3.5 bg-[var(--bg-surface-raised)] border-b border-[var(--border)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    Terms checker · GlowBotanics_Agreement_v2.pdf
                  </span>
                </div>
                <span className="dg-badge dg-badge-neutral tabular-nums shrink-0">
                  2.4 MB · 4 pages
                </span>
              </div>

              {/* Summary Header Bar */}
              <div className="p-5 sm:p-6 border-b border-[var(--border)] bg-[var(--bg-surface)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-center justify-center text-[var(--warning-text)] shrink-0">
                      <FileCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-[15px] font-semibold text-[var(--text-primary)]">
                          Clause review summary
                        </span>
                        <span className="dg-badge dg-badge-success">
                          High confidence
                        </span>
                        <span className="dg-badge dg-badge-warning tabular-nums">
                          2 items to clarify
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--text-muted)] mt-1 tabular-nums">
                        Brand deal value:{' '}
                        <span className="text-[var(--text-primary)] font-medium">₹45,000</span> · Net 45 days · 90-day organic license
                      </p>
                    </div>
                  </div>

                  {/* Tab Selector */}
                  <div className="inline-flex items-center bg-[var(--bg-surface-raised)] rounded-lg p-1 border border-[var(--border)] text-[12px] shrink-0 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setActiveTab('flags')}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                        activeTab === 'flags'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Red flags (2)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('clauses')}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                        activeTab === 'clauses'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Key terms
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('questions')}
                      className={`px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                        activeTab === 'questions'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Questions (3)
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Body */}
              <div className="p-5 sm:p-6 space-y-3.5 bg-[var(--bg-page)]">
                {activeTab === 'flags' && (
                  <>
                    <div className="p-4 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)]">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="w-4 h-4 text-[var(--danger-text)] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-semibold text-[var(--danger-text)]">
                              Uncapped paid whitelisting rights
                            </span>
                            <span className="dg-badge dg-badge-danger">
                              Section 3
                            </span>
                          </div>
                          <p className="text-[13px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                            Clause grants brand access to run Meta Partnership Ads worldwide for 60 days with no additional amplification budget or creator compensation.
                          </p>
                          <div className="mt-2.5 text-[12px] text-[var(--text-secondary)] bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border)]">
                            <span className="block text-[12px] font-medium text-[var(--text-muted)] mb-0.5">
                              Original clause
                            </span>
                            "Brand may whitelist Influencer's profile for Meta Partnership Ads and Spark Ads for a period of 60 days worldwide."
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)]">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="w-4 h-4 text-[var(--warning-text)] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-semibold text-[var(--warning-text)]">
                              Conflicting posting dates
                            </span>
                            <span className="dg-badge dg-badge-warning">
                              Clause 1 vs Clause 4
                            </span>
                          </div>
                          <p className="text-[13px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                            Section 1 states live posting on Oct 25, 2026, while Section 4 references Oct 22, 2026. Clarify with brand prior to signature.
                          </p>
                          <div className="mt-2.5 text-[12px] text-[var(--text-secondary)] bg-[var(--bg-surface)] p-3 rounded-lg border border-[var(--border)]">
                            <span className="block text-[12px] font-medium text-[var(--text-muted)] mb-0.5">
                              Original excerpts
                            </span>
                            "Approved content must be published on Oct 25..." vs "Final content posting is scheduled for Oct 22..."
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'clauses' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                      <div className="text-[12px] font-medium text-[var(--text-muted)]">
                        Deliverables
                      </div>
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] mt-1">
                        2 Reels + 3 Story Frames
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-1">
                        Draft deadline Oct 15 · 2 revision rounds
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                      <div className="text-[12px] font-medium text-[var(--text-muted)]">
                        Payment terms
                      </div>
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 tabular-nums">
                        ₹45,000 · Net 45 Days
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-1">
                        Post-publication GST invoice required
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                      <div className="text-[12px] font-medium text-[var(--text-muted)]">
                        Usage period
                      </div>
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] mt-1">
                        90 Days Organic Reposting
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-1">
                        Brand social handles only · No TV/Print
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                      <div className="text-[12px] font-medium text-[var(--text-muted)]">
                        Exclusivity
                      </div>
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] mt-1">
                        60 Days Total (30 Before / 30 After)
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-1">
                        Organic skincare competitors only
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'questions' && (
                  <div className="space-y-2.5">
                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[13px]">
                      <span className="text-[var(--accent)] font-semibold mr-2 tabular-nums">Q1</span>
                      <span className="text-[var(--text-primary)]">
                        "Could we clarify the posting date between Clause 1 (Oct 25) and Clause 4 (Oct 22)?"
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[13px]">
                      <span className="text-[var(--accent)] font-semibold mr-2 tabular-nums">Q2</span>
                      <span className="text-[var(--text-primary)]">
                        "For Meta ad whitelisting, our standard package caps paid usage at 30 days. Can we align on that?"
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[13px]">
                      <span className="text-[var(--accent)] font-semibold mr-2 tabular-nums">Q3</span>
                      <span className="text-[var(--text-primary)]">
                        "Is Net 30 payment possible instead of Net 45 upon delivery of verified live links?"
                      </span>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="tabular-nums">Extracted 1,420 words across 7 clauses</span>
                  </div>
                  <span className="text-[var(--success-text)] font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Extraction complete</span>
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
