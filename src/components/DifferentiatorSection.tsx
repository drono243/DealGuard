import React from 'react';
import { DollarSign, Shield, Bell } from 'lucide-react';

export const DifferentiatorSection: React.FC = () => {
  return (
    <section
      id="differentiator"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)] relative"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
        <span className="text-[13px] font-medium text-[var(--accent)]">
          The difference
        </span>

        <h2 className="mt-2.5 text-[clamp(1.85rem,3.6vw,2.65rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.18]">
          Not another content planner.
        </h2>

        <p className="mt-4 text-[15px] sm:text-[17px] text-[var(--text-secondary)] max-w-2xl mx-auto leading-[1.6]">
          DealGuard isn't here to tell you what to post. It's built for the part of being a creator that happens after someone says,{' '}
          <span className="text-[var(--text-primary)] font-medium">“Let's work together.”</span>
        </p>

        {/* Three statements */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="dg-card p-6">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mb-4">
              <DollarSign className="w-4 h-4" />
            </div>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
              Track the money.
            </h3>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Every outstanding rupee accounted for. Due dates calculated down to the day without manual guesswork.
            </p>
          </div>

          <div className="dg-card p-6">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mb-4">
              <Shield className="w-4 h-4" />
            </div>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
              Track the rights.
            </h3>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Never let brands keep running paid campaigns with your likeness after the license term expires.
            </p>
          </div>

          <div className="dg-card p-6">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mb-4">
              <Bell className="w-4 h-4" />
            </div>
            <h3 className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
              Never forget the follow-up.
            </h3>
            <p className="mt-2 text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Polite, professional nudges ready when invoices go unpaid or renewal opportunities emerge.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
