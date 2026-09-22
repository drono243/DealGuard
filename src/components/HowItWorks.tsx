import React from 'react';
import { PlusCircle, CalendarCheck, BellRing } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      num: '01',
      title: 'Add the deal',
      description: 'Enter the brand, amount, deliverables, payment date and usage period.',
      icon: PlusCircle,
      tag: 'Takes 30 seconds',
    },
    {
      num: '02',
      title: 'DealGuard watches the dates',
      description: 'Payment deadlines and usage-rights expiry dates stay visible.',
      icon: CalendarCheck,
      tag: 'Zero manual math',
    },
    {
      num: '03',
      title: 'Get reminded',
      description: 'Know when to follow up, collect payment or discuss renewal.',
      icon: BellRing,
      tag: 'Polite templates ready',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-28 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="max-w-xl mb-16">
          <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
            Process
          </span>
          <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.5rem)] font-semibold tracking-tight text-white leading-tight">
            From messy deal to tracked deal.
          </h2>
          <p className="mt-3 text-sm text-zinc-400">
            A frictionless workflow built directly around how creator contracts actually work.
          </p>
        </div>

        {/* 3 Step Editorial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="p-6 sm:p-7 rounded-xl bg-[#0e1016] border border-white/[0.07] hover:border-white/[0.14] transition-all duration-200 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <span className="text-2xl font-mono font-medium text-zinc-400 group-hover:text-zinc-200 transition-colors">
                      {step.num}
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.06] text-zinc-400">
                      {step.tag}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-white tracking-tight">
                    {step.title}
                  </h3>

                  <p className="mt-2.5 text-sm text-zinc-400 leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="mt-8 pt-5 border-t border-white/[0.05] flex items-center gap-2 text-xs text-zinc-400 font-mono">
                  <Icon className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Always synchronized</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
