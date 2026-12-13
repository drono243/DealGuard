import React from 'react';
import { FileUp, CalendarCheck, Mail, RefreshCw, CheckCircle2 } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const storyStages = [
    {
      num: '01',
      title: 'Import contract & check clauses',
      exampleBadge: 'GlowBotanics · ₹45,000',
      description:
        'Upload a brand PDF or paste the brief. DealGuard extracts the fee, Net-45 terms, deliverables, and usage dates—while showing original clauses next to anything to clarify.',
      icon: FileUp,
      statusText: 'Fields pre-filled in 1 click',
    },
    {
      num: '02',
      title: 'Track milestones & invoice due dates',
      exampleBadge: 'Deliverables → Invoice Sent',
      description:
        'Move the collaboration through clear workflow stages from Draft and Delivered to Invoice Sent. Upcoming payment due dates stay visible so nothing slips quietly.',
      icon: CalendarCheck,
      statusText: 'Clear stage visibility',
    },
    {
      num: '03',
      title: 'Prepare polite follow-ups',
      exampleBadge: 'Payment & License Check',
      description:
        'If an invoice goes past due or paid usage rights approach expiry, copy a pre-filled email or DM reminder tailored to your deal terms. You stay in control of every send.',
      icon: Mail,
      statusText: 'Email & DM drafts ready',
    },
    {
      num: '04',
      title: 'Renew licensing or close cleanly',
      exampleBadge: 'Renewed or Archived',
      description:
        'Pitch a 30/60-day usage extension linked directly to the original campaign, or close the deal with outcome notes, a complete activity log, and anytime CSV/JSON export.',
      icon: RefreshCw,
      statusText: 'Full history preserved',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="max-w-2xl mb-12">
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
            End-to-End Creator Deal Story
          </span>
          <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.5rem)] font-semibold tracking-tight text-white leading-tight">
            One workflow from contract upload to final payout or renewal.
          </h2>
          <p className="mt-3 text-sm text-zinc-400">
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
                className="p-6 rounded-xl bg-[#0e1016] border border-white/[0.07] hover:border-white/[0.14] transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-6 gap-2">
                    <span className="text-xl font-mono font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">
                      {step.num}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-zinc-300 truncate">
                      {step.exampleBadge}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-white tracking-tight">
                    {step.title}
                  </h3>

                  <p className="mt-2.5 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="mt-7 pt-4 border-t border-white/[0.05] flex items-center gap-2 text-xs text-zinc-400 font-mono">
                  <Icon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{step.statusText}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Honest Creator Validation & Pilot Feedback Block */}
        <div className="mt-10 p-6 rounded-xl bg-[#0d0f15] border border-white/[0.07] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              Built Around Real Creator Bottlenecks
            </span>
            <h3 className="text-base font-semibold text-white">
              Designed with creator feedback — grounded in honest workflow boundaries.
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              DealGuard focuses on reducing manual contract data entry, keeping overdue invoices visible, catching expiring whitelisting windows early, and letting you export or delete your records anytime. Currently open for creator pilot feedback at{' '}
              <a
                href="mailto:support@dealguard.app"
                className="text-zinc-200 underline underline-offset-2 hover:text-white"
              >
                support@dealguard.app
              </a>
              .
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 text-xs">
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] flex items-center gap-2 text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>PDF-to-Deal Import</span>
            </div>
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] flex items-center gap-2 text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Side-by-Side Clauses</span>
            </div>
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] flex items-center gap-2 text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>1-Click Follow-Up Drafts</span>
            </div>
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-white/[0.06] flex items-center gap-2 text-zinc-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Full CSV / JSON Export</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
