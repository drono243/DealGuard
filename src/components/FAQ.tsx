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
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)] relative"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12">
          <span className="text-[13px] font-medium text-[var(--accent)]">
            Common questions
          </span>
          <h2 className="mt-2.5 text-[clamp(1.85rem,3.6vw,2.5rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
            Frequently asked questions.
          </h2>
          <p className="mt-3 text-[15px] text-[var(--text-secondary)]">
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
                className="dg-card overflow-hidden transition-colors hover:border-[var(--border-strong)]"
              >
                <button
                  type="button"
                  onClick={() => toggleAccordion(index)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-[15px] font-medium text-[var(--text-primary)] cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="leading-snug">{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--accent)]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-2 text-[14px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border)]">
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
