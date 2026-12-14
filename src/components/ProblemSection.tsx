import React from 'react';
import { MessageSquare, Mail, Table, Phone, FileText, CheckCircle2, Shield } from 'lucide-react';

export const ProblemSection: React.FC = () => {
  const fragmentedSources = [
    { name: 'Instagram DM', role: 'Initial pitch & negotiation chat', icon: MessageSquare },
    { name: 'Gmail', role: 'Signed contracts & PDF deliverables', icon: Mail },
    { name: 'Google Sheets', role: 'Outdated manual deal spreadsheets', icon: Table },
    { name: 'WhatsApp', role: 'Urgent client edits & voice notes', icon: Phone },
    { name: 'Notes app', role: 'Quick reminders & unpaid bullet points', icon: FileText },
  ];

  const lostThings = [
    'Payment dates',
    'Invoices',
    'Usage periods',
    'Renewals',
    'Follow-ups',
  ];

  return (
    <section
      id="problem-section"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-16">
          <span className="text-[13px] font-medium text-[var(--accent)]">
            The fragmented reality
          </span>
          <h2 className="mt-2.5 text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
            Your brand deals shouldn't live in five different places.
          </h2>
          <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] leading-[1.6]">
            Creators don't usually lose money because they don't work hard. They lose track when agreements are scattered across disconnected inboxes.
          </p>
        </div>

        {/* Timeline & Unified Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Vertical Timeline */}
          <div className="md:col-span-6 flex flex-col justify-between">
            <div>
              <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)] mb-6">
                Where deals currently scatter
              </h3>

              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[15px] before:top-4 before:bottom-4 before:w-px before:bg-[var(--border)]">
                {fragmentedSources.map((source) => {
                  const Icon = source.icon;
                  return (
                    <div
                      key={source.name}
                      className="relative flex items-start gap-4 group"
                    >
                      <div className="relative z-10 -ml-6 w-8 h-8 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] shrink-0 transition-transform duration-150 group-hover:scale-105">
                        <Icon className="w-4 h-4" strokeWidth={1.8} />
                      </div>
                      <div className="flex-1 pb-1">
                        <div className="text-[14px] font-semibold text-[var(--text-primary)] leading-snug">
                          {source.name}
                        </div>
                        <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                          {source.role}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Unified Outcome Card */}
          <div className="md:col-span-6 flex">
            <div className="dg-card w-full p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[13px] font-medium text-[var(--accent)] mb-5">
                  <Shield className="w-3.5 h-3.5" />
                  <span>DealGuard</span>
                </div>

                <h3 className="text-[22px] sm:text-[24px] font-semibold text-[var(--text-primary)] tracking-[-0.015em] leading-[1.25]">
                  Everything in one place.
                </h3>

                <p className="mt-3 text-[14px] sm:text-[15px] text-[var(--text-secondary)] leading-[1.6]">
                  When you sign a contract, record the terms once. DealGuard handles tracking deadlines, reminding overdue invoices, and monitoring usage windows without mental friction.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-[var(--border)]">
                <div className="text-[13px] font-semibold text-[var(--text-primary)] mb-3.5">
                  Never lose track of
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lostThings.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
