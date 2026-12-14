import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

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
      action: 'Follow up today',
      actionUrgent: true,
      category: '2 Reels agreement in review',
    },
    {
      brand: 'CreatorFuel',
      lastContact: '2 days ago',
      status: 'Negotiating',
      statusVariant: 'neutral' as const,
      action: 'Follow up tomorrow',
      actionUrgent: false,
      category: 'Deliverable rate check',
    },
    {
      brand: 'UrbanCase',
      lastContact: '11 days ago',
      status: 'No response',
      statusVariant: 'danger' as const,
      action: 'Follow up now',
      actionUrgent: true,
      category: 'Q4 product launch pitch',
    },
    {
      brand: 'FitForm',
      lastContact: '1 day ago',
      status: 'Interested',
      statusVariant: 'success' as const,
      action: 'Waiting',
      actionUrgent: false,
      category: 'Inbound brand lead',
    },
  ];

  const lifecycleSteps = [
    {
      step: '1',
      phase: 'Get the deal',
      title: 'Follow up with brands',
      description: 'Prevent negotiations from stalling in the inbox',
    },
    {
      step: '2',
      phase: 'Manage the deal',
      title: 'Track payments',
      description: 'Keep unpaid invoices visible and ready to nudge',
    },
    {
      step: '3',
      phase: 'Protect the deal',
      title: 'Track usage rights',
      description: 'Monitor ad licenses, exclusivity, and renewal fees',
    },
  ];

  return (
    <section
      id="features-followups"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Text / Editorial */}
          <div className="lg:col-span-5 order-2 lg:order-1">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              Follow-ups
            </span>

            <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
              Don't let good brand deals go cold.
            </h2>

            <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] leading-[1.6]">
              Deal conversations disappear into DMs and inboxes. DealGuard keeps track of who needs a reply, when to follow up, and which opportunities are going quiet.
            </p>

            <div className="mt-8 space-y-6 pt-6 border-t border-[var(--border)]">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Know who needs a reply
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                  See conversations that have gone quiet.
                </p>
              </div>

              <div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Never forget a follow-up
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Set a simple date for your next check-in.
                </p>
              </div>

              <div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Keep opportunities visible
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                  See active conversations before they disappear into your inbox.
                </p>
              </div>
            </div>

            <div className="mt-8">
              <button
                id="followups-cta"
                onClick={onActionClick}
                className="dg-btn dg-btn-secondary"
              >
                <span>Track conversations</span>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </div>

          {/* Right Product Visual */}
          <div className="lg:col-span-7 order-1 lg:order-2 space-y-4">
            <div className="dg-card p-6 sm:p-7">
              {/* Card Header */}
              <div className="flex items-center justify-between pb-5 mb-5 border-b border-[var(--border)]">
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-muted)]">
                    Follow-ups
                  </div>
                  <div className="text-[18px] font-semibold text-[var(--text-primary)] mt-0.5 tracking-[-0.01em]">
                    4 conversations need attention
                  </div>
                </div>

                <span className="dg-badge dg-badge-neutral">
                  Pipeline status
                </span>
              </div>

              {/* Conversation Rows */}
              <div className="space-y-2.5">
                {followUpRows.map((row) => {
                  const isTriggered = activeAction === row.brand;
                  return (
                    <div
                      key={row.brand}
                      className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                              {row.brand}
                            </span>
                            <span
                              className={`dg-badge ${
                                row.statusVariant === 'danger'
                                  ? 'dg-badge-danger'
                                  : row.statusVariant === 'warning'
                                  ? 'dg-badge-warning'
                                  : row.statusVariant === 'success'
                                  ? 'dg-badge-success'
                                  : 'dg-badge-neutral'
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>
                          <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
                            Last contact: <span className="text-[var(--text-secondary)] font-medium">{row.lastContact}</span> · {row.category}
                          </div>
                        </div>

                        <div className="sm:text-right shrink-0">
                          <button
                            type="button"
                            onClick={() => setActiveAction(row.brand)}
                            className={`dg-btn dg-btn-sm ${
                              row.actionUrgent || isTriggered
                                ? 'dg-btn-primary'
                                : 'dg-btn-secondary'
                            }`}
                          >
                            <span>{isTriggered ? 'Draft opened' : row.action}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Insight Summary Card */}
            <div className="dg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    4 opportunities
                  </span>
                  <span className="text-[var(--border-strong)]">·</span>
                  <span className="text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                    ₹32,400 potential deal value
                  </span>
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  Based on active conversations you're currently tracking.
                </p>
              </div>

              <span className="dg-badge dg-badge-neutral shrink-0 self-start sm:self-center">
                Sample simulation
              </span>
            </div>
          </div>
        </div>

        {/* Complete Lifecycle Progression (Clean Connected Steps, No ArrowDown) */}
        <div className="mt-20 pt-14 border-t border-[var(--border)]">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              The complete lifecycle
            </span>
            <p className="text-[15px] text-[var(--text-secondary)] mt-1.5">
              How DealGuard protects your business from first DM to final license expiration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {lifecycleSteps.map((item) => (
              <div
                key={item.step}
                className="dg-card p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] text-[13px] font-semibold flex items-center justify-center tabular-nums">
                      {item.step}
                    </span>
                    <span className="text-[13px] font-medium text-[var(--text-muted)]">
                      {item.phase}
                    </span>
                  </div>
                  <div className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                </div>
                <div className="mt-2 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {item.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
