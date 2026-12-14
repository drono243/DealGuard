import React from 'react';
import { FileUp, CalendarCheck, Mail, RefreshCw, CheckCircle2 } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const storyStages = [
    {
      num: '1',
      title: 'Import contract & check clauses',
      exampleBadge: 'GlowBotanics · ₹45,000',
      description:
        'Upload a brand PDF or paste the brief. DealGuard extracts the fee, Net-45 terms, deliverables, and usage dates—while showing original clauses next to anything to clarify.',
      icon: FileUp,
      statusText: 'Fields pre-filled in 1 click',
    },
    {
      num: '2',
      title: 'Track milestones & invoice due dates',
      exampleBadge: 'Deliverables → Invoice sent',
      description:
        'Move the collaboration through clear workflow stages from Draft and Delivered to Invoice Sent. Upcoming payment due dates stay visible so nothing slips quietly.',
      icon: CalendarCheck,
      statusText: 'Clear stage visibility',
    },
    {
      num: '3',
      title: 'Prepare polite follow-ups',
      exampleBadge: 'Payment & license check',
      description:
        'If an invoice goes past due or paid usage rights approach expiry, copy a pre-filled email or DM reminder tailored to your deal terms. You stay in control of every send.',
      icon: Mail,
      statusText: 'Email & DM drafts ready',
    },
    {
      num: '4',
      title: 'Renew licensing or close cleanly',
      exampleBadge: 'Renewed or archived',
      description:
        'Pitch a 30/60-day usage extension linked directly to the original campaign, or close the deal with outcome notes, a complete activity log, and anytime CSV/JSON export.',
      icon: RefreshCw,
      statusText: 'Full history preserved',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="max-w-2xl mb-12">
          <span className="text-[13px] font-medium text-[var(--accent)]">
            End-to-end creator deal story
          </span>
          <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
            One workflow from contract upload to final payout or renewal.
          </h2>
          <p className="mt-3 text-[15px] text-[var(--text-secondary)] leading-[1.6]">
            Follow how one ₹45,000 skincare collaboration moves cleanly through DealGuard without scattered spreadsheets, missed Net-45 dates, or forgotten ad usage windows.
          </p>
        </div>

        {/* 4 Stage Narrative Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {storyStages.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="dg-card-interactive p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5 gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] text-[13px] font-semibold flex items-center justify-center tabular-nums">
                      {step.num}
                    </span>
                    <span className="dg-badge dg-badge-neutral truncate tabular-nums">
                      {step.exampleBadge}
                    </span>
                  </div>

                  <h3 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em] leading-snug">
                    {step.title}
                  </h3>

                  <p className="mt-2.5 text-[13px] sm:text-[14px] text-[var(--text-secondary)] leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center gap-2 text-[12px] font-medium text-[var(--text-muted)]">
                  <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span>{step.statusText}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pilot Feedback Block */}
        <div className="mt-10 dg-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-[var(--bg-surface-raised)]">
          <div className="space-y-1.5 max-w-2xl">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              Built around real creator bottlenecks
            </span>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Designed with creator feedback — grounded in honest workflow boundaries.
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              DealGuard focuses on reducing manual contract data entry, keeping overdue invoices visible, catching expiring whitelisting windows early, and letting you export or delete your records anytime. Currently open for creator pilot feedback at{' '}
              <a
                href="mailto:support@dealguard.app"
                className="text-[var(--accent)] font-medium hover:underline underline-offset-2"
              >
                support@dealguard.app
              </a>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0 text-[13px]">
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] flex items-center gap-2 text-[var(--text-primary)] font-medium">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>PDF-to-Deal Import</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] flex items-center gap-2 text-[var(--text-primary)] font-medium">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>Side-by-Side Clauses</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] flex items-center gap-2 text-[var(--text-primary)] font-medium">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>1-Click Follow-Up Drafts</span>
            </div>
            <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] flex items-center gap-2 text-[var(--text-primary)] font-medium">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span>Full CSV / JSON Export</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
