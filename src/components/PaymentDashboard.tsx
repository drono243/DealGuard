import React from 'react';
import { ArrowRight, Clock, AlertTriangle, CheckCircle } from 'lucide-react';

interface PaymentDashboardProps {
  onActionClick: () => void;
}

export const PaymentDashboard: React.FC<PaymentDashboardProps> = ({ onActionClick }) => {
  return (
    <section
      id="features-payments"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              Payments
            </span>

            <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
              Know exactly who still owes you.
            </h2>

            <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] leading-[1.6]">
              Stop searching old emails and DMs to remember whether a brand paid. DealGuard keeps every deal, invoice and payment deadline visible.
            </p>

            <div className="mt-6 flex flex-col space-y-3 text-[14px] text-[var(--text-secondary)]">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[var(--warning-text)] shrink-0 mt-0.5" />
                <span>Clear overdue visibility calculated from your agreed due dates</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <span>Polite invoice nudge drafts ready to copy—brands pay you directly</span>
              </div>
            </div>

            <div className="mt-8">
              <button
                id="track-payments-cta"
                onClick={onActionClick}
                className="dg-btn dg-btn-secondary"
              >
                <span>Track payments</span>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </div>

          {/* Right Product UI Card */}
          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="dg-card p-6 sm:p-7">
              {/* Header metrics */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-[var(--border)] gap-4">
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-muted)]">
                    Outstanding receivable
                  </div>
                  <div className="text-[32px] font-semibold text-[var(--text-primary)] tracking-[-0.02em] tabular-nums mt-1 leading-tight">
                    ₹28,400{' '}
                    <span className="text-[14px] font-normal text-[var(--text-muted)]">
                      outstanding
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="dg-badge dg-badge-warning tabular-nums">
                    2 invoices overdue
                  </span>
                </div>
              </div>

              {/* Status Breakdown Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                  <div className="flex items-center gap-1.5 text-[13px] text-[var(--warning-text)] font-medium">
                    <AlertTriangle className="w-4 h-4" />
                    <span>2 overdue</span>
                  </div>
                  <div className="text-[20px] font-semibold text-[var(--text-primary)] tabular-nums mt-1.5">
                    ₹16,500
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    Needs follow-up
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                  <div className="flex items-center gap-1.5 text-[13px] text-[var(--accent)] font-medium">
                    <Clock className="w-4 h-4" />
                    <span>1 due this week</span>
                  </div>
                  <div className="text-[20px] font-semibold text-[var(--text-primary)] tabular-nums mt-1.5">
                    ₹8,500
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    Due in 7 days
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                  <div className="flex items-center gap-1.5 text-[13px] text-[var(--success-text)] font-medium">
                    <CheckCircle className="w-4 h-4" />
                    <span>4 paid this month</span>
                  </div>
                  <div className="text-[20px] font-semibold text-[var(--text-primary)] tabular-nums mt-1.5">
                    ₹42,000
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    Marked paid by creator
                  </div>
                </div>
              </div>

              {/* Itemised Queue */}
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[var(--warning-bg)] text-[var(--warning-text)] border border-[var(--warning-border)] flex items-center justify-center font-semibold text-[12px] shrink-0">
                      NS
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                        NovaSkin · 2 Reels
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        Due Sep 18 (8 days overdue)
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹12,000
                    </div>
                    <span className="text-[12px] font-medium text-[var(--warning-text)]">
                      Prepare reminder draft
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] flex items-center justify-center font-semibold text-[12px] shrink-0">
                      CF
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                        CreatorFuel · 1 Reel
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        Due Sep 29 (Due in 7 days)
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                      ₹8,500
                    </div>
                    <span className="text-[12px] text-[var(--text-muted)]">
                      Scheduled alert
                    </span>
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
