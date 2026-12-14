import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';

export const HeroDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'payments' | 'usage'>('payments');
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  return (
    <div
      id="hero-dashboard-container"
      className="dg-card overflow-hidden transition-colors duration-200 hover:border-[var(--border-strong)]"
    >
      {/* Top Application Bar */}
      <div className="px-4 py-3 bg-[var(--bg-surface-raised)] border-b border-[var(--border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>DealGuard Vault</span>
        </div>

        <span className="dg-badge dg-badge-success">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Workspace synced</span>
        </span>
      </div>

      {/* Mini Controls & Segmented Tab Switcher */}
      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-[var(--border)]">
          <div>
            <div className="text-[12px] font-medium text-[var(--text-muted)]">
              Deal tracker
            </div>
            <div className="text-[15px] font-semibold text-[var(--text-primary)] mt-0.5">
              Current campaign roster
            </div>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px]">
            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeTab === 'payments'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tracked invoices
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('usage')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeTab === 'usage'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Usage rights (3)
            </button>
          </div>
        </div>

        {/* Dynamic Viewport */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Panel 1: Open Invoices */}
          <div
            className={`lg:col-span-7 flex flex-col ${
              activeTab === 'payments' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] mb-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Open invoices tracked
                </span>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  3 unpaid invoices
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                <span className="text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)] tabular-nums">
                  ₹28,400
                </span>
                <span className="dg-badge dg-badge-warning">
                  <AlertCircle className="w-3 h-3" />
                  <span>1 urgent follow-up</span>
                </span>
              </div>
            </div>

            {/* Deal Rows */}
            <div className="space-y-2.5">
              {/* Row 1: NovaSkin */}
              <div
                onMouseEnter={() => setHoveredRow('novaskin')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3.5 rounded-xl border transition-colors duration-150 ${
                  hoveredRow === 'novaskin'
                    ? 'bg-[var(--bg-surface-raised)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        NovaSkin
                      </span>
                      <span className="dg-badge dg-badge-warning tabular-nums">
                        8 days overdue
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      Due Sep 18 · Instagram Reel
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹12,000
                    </span>
                    <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                      Reminded 2d ago
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: CreatorFuel */}
              <div
                onMouseEnter={() => setHoveredRow('creatorfuel')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3.5 rounded-xl border transition-colors duration-150 ${
                  hoveredRow === 'creatorfuel'
                    ? 'bg-[var(--bg-surface-raised)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        CreatorFuel
                      </span>
                      <span className="dg-badge dg-badge-neutral tabular-nums">
                        Due in 7 days
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      Due Sep 29 · Sponsored Segment
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹8,500
                    </span>
                    <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                      Net 15 terms
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: UrbanCase */}
              <div
                onMouseEnter={() => setHoveredRow('urbancase')}
                onMouseLeave={() => setHoveredRow(null)}
                className={`p-3.5 rounded-xl border transition-colors duration-150 ${
                  hoveredRow === 'urbancase'
                    ? 'bg-[var(--bg-surface-raised)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        UrbanCase
                      </span>
                      <span className="dg-badge dg-badge-accent">
                        Invoice sent
                      </span>
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      Due Oct 04 · UGC Reel Pack
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹7,900
                    </span>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      PDF dispatched
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Panel 2: Usage Rights */}
          <div
            className={`lg:col-span-5 flex flex-col ${
              activeTab === 'usage' ? 'block' : 'hidden lg:flex'
            }`}
          >
            <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] mb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Usage rights
                </span>
                <span className="dg-badge dg-badge-warning">
                  Review needed
                </span>
              </div>
              <div className="mt-1.5">
                <span className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                  3 deals need attention
                </span>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  Ad licenses nearing contractual expiration
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      NovaSkin
                    </div>
                    <div className="text-[12px] text-[var(--warning-text)] font-medium mt-0.5">
                      Paid ads
                    </div>
                  </div>
                  <span className="dg-badge dg-badge-warning tabular-nums">
                    Expires Oct 04
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      CreatorFuel
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                      Organic usage
                    </div>
                  </div>
                  <span className="dg-badge dg-badge-neutral tabular-nums">
                    Expires Nov 12
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      UrbanCase
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                      Paid + organic
                    </div>
                  </div>
                  <span className="dg-badge dg-badge-neutral tabular-nums">
                    Expires Dec 02
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info bar */}
        <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Follow-up draft templates ready</span>
          </div>
          <span>PDF import &amp; CSV export</span>
        </div>
      </div>
    </div>
  );
};
