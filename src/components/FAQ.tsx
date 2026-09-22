import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_LIST } from '../data/mockData';

export const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleAccordion = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section
      id="faq"
      className="py-20 sm:py-28 border-t border-white/[0.06] bg-[#090a0d] relative"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-14">
          <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-400">
            Common Questions
          </span>
          <h2 className="mt-3 text-[clamp(2rem,3.8vw,2.6rem)] font-semibold tracking-tight text-white leading-tight">
            Frequently asked questions.
          </h2>
          <p className="mt-3 text-sm text-zinc-400">
            Straight answers about how DealGuard protects your deals and workflow.
          </p>
        </div>

        {/* Clean Accordion List */}
        <div className="space-y-3">
          {FAQ_LIST.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={item.question}
                className="rounded-lg bg-[#0e1017] border border-white/[0.07] overflow-hidden transition-all duration-150 hover:border-white/[0.12]"
              >
                <button
                  onClick={() => toggleAccordion(index)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-medium text-zinc-200 hover:text-white transition-colors"
                  aria-expanded={isOpen}
                >
                  <span className="leading-snug">{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-zinc-200' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-zinc-400 leading-relaxed border-t border-white/[0.04]">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
