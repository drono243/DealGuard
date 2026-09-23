import React from 'react';
import { ArrowDown, MessageSquare, Mail, Table, Phone, FileText, CheckCircle2, Shield } from 'lucide-react';

export const ProblemSection: React.FC = () => {
  const fragmentedSources = [
    { name: 'Instagram DM', role: 'Initial pitch & negotiation chat', icon: MessageSquare },
    { name: 'Gmail', role: 'Signed contracts & PDF deliverables', icon: Mail },
    { name: 'Google Sheets', role: 'Outdated manual deal spreadsheets', icon: Table },
    { name: 'WhatsApp', role: 'Urgent client edits & voice notes', icon: Phone },
    { name: 'Notes app', role: 'Quick reminders & unpaid bullet points', icon: FileText },
  ];

  const lostThings = [
    'payment dates',
    'invoices',
    'usage periods',
    'renewals',
    'follow-ups',
  ];

  return (
    <section
      id="problem-section"
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="max-w-2xl mx-auto text-center mb-12 sm:mb-14">
          <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            The Fragmented Reality
          </span>
          <h2 className="mt-2.5 text-[clamp(1.75rem,3.2vw,2.5rem)] font-semibold tracking-tight text-white leading-tight">
            Your brand deals shouldn't live in five different places.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed">
            Creators don't usually lose money because they don't work hard. They lose track when agreements are scattered across disconnected inboxes.
          </p>
        </div>

        {/* Visual Fragmented Workflow into DealGuard - Fixed Issue 13: items-stretch to balance column heights */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
          {/* Fragmented chain */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-2.5">
            <div className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
              Where deals currently scatter:
            </div>

            {fragmentedSources.map((source, index) => {
              const Icon = source.icon;
              return (
                <div key={source.name} className="w-full flex flex-col items-center sm:items-start">
                  <div className="w-full p-3 rounded-lg bg-zinc-900/40 border border-white/[0.06] flex items-center justify-between hover:border-white/[0.1] transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded bg-zinc-800/80 flex items-center justify-center text-zinc-400">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-medium text-zinc-300">
                        {source.name}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-400 font-mono">
                      {source.role}
                    </span>
                  </div>

                  {index < fragmentedSources.length - 1 && (
                    <div className="py-1 text-zinc-400 flex items-center justify-center">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Unified Outcome: DealGuard - Fixed Issue 13: h-full and flex column to match left side height */}
          <div className="md:col-span-6 flex">
            <div className="w-full p-6 sm:p-8 rounded-xl bg-[#0e1017] border border-white/[0.1] relative shadow-xl flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-200 mb-4">
                  <Shield className="w-3.5 h-3.5 text-zinc-300" />
                  <span>DealGuard</span>
                </div>

                <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                  Everything in one place.
                </h3>

                <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                  When you sign a contract, record the terms once. DealGuard handles tracking deadlines, reminding overdue invoices, and monitoring usage windows without mental friction.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-white/[0.06]">
                <div className="text-xs font-mono text-zinc-400 uppercase tracking-wider mb-3">
                  Never lose track of:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lostThings.map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 text-xs font-medium text-zinc-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="capitalize">{item}</span>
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
