import React, { useState } from 'react';
import { ArrowRight, Bell, Radio, Check, ShieldAlert } from 'lucide-react';

interface UsageDashboardProps {
  onActionClick: () => void;
}

export const UsageDashboard: React.FC<UsageDashboardProps> = ({ onActionClick }) => {
  const [reminderSet, setReminderSet] = useState(false);

  return (
    <section
      id="features-usage"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative overflow-hidden"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Product UI Card */}
          <div className="lg:col-span-7">
            <div className="dg-card p-6 sm:p-8">
              {/* Top Card Header */}
              <div className="flex items-center justify-between pb-5 mb-5 border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[var(--warning-text)]" />
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Usage ending soon
                  </span>
                </div>
                <span className="dg-badge dg-badge-neutral tabular-nums">
                  License #DL-8821
                </span>
              </div>

              {/* Central Featured Usage Alert */}
              <div className="p-5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] mb-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                        NovaSkin
                      </h3>
                      <span className="dg-badge dg-badge-warning">
                        Paid advertising
                      </span>
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                      Meta Ads Whitelisting &amp; Brand Account Amplification
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-[13px] text-[var(--warning-text)] font-semibold block tabular-nums">
                      Expires in 12 days
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                      End date: Oct 04, 2026
                    </span>
                  </div>
                </div>

                {/* Progress bar timeline */}
                <div className="mt-4">
                  <div className="flex justify-between text-[12px] text-[var(--text-muted)] tabular-nums mb-1.5">
                    <span>Campaign start (Jul 04)</span>
                    <span>78 of 90 days elapsed</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden">
                    <div className="h-full bg-[var(--accent)] rounded-full w-[87%]" />
                  </div>
                </div>
              </div>

              {/* Action trigger row */}
              <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[14px] font-medium text-[var(--text-primary)]">
                    Usage rights extension proposal
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                    Estimated renewal fee for additional 30 days: ₹6,000 – ₹8,000
                  </div>
                </div>

                <button
                  id="set-reminder-interactive-btn"
                  type="button"
                  onClick={() => setReminderSet(!reminderSet)}
                  className={`dg-btn dg-btn-sm shrink-0 ${
                    reminderSet ? 'dg-btn-primary' : 'dg-btn-secondary'
                  }`}
                >
                  {reminderSet ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Reminder active</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4 text-[var(--text-secondary)]" />
                      <span>Set reminder</span>
                    </>
                  )}
                </button>
              </div>

              {/* Exclusivity note */}
              <div className="mt-4 flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                <Radio className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span>Skincare category exclusivity also concludes on Oct 04</span>
              </div>
            </div>
          </div>

          {/* Right Text / Editorial */}
          <div className="lg:col-span-5">
            <span className="text-[13px] font-medium text-[var(--accent)]">
              Usage rights
            </span>

            <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
              Know when a brand's usage ends.
            </h2>

            <p className="mt-4 text-[15px] sm:text-[16px] text-[var(--text-secondary)] leading-[1.6]">
              A brand's permission to use your content doesn't have to disappear into an old contract. DealGuard reminds you before usage periods expire.
            </p>

            <div className="mt-6 space-y-3 text-[14px] text-[var(--text-secondary)]">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[var(--warning-text)] mt-0.5 shrink-0" />
                <span>
                  Never let brands secretly run paid ads on your videos long after the licensed 30 or 60 days ended.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                <span>
                  Open warm renewal conversations to charge an extra 30–50% usage extension fee before the window shuts.
                </span>
              </div>
            </div>

            <div className="mt-8">
              <button
                id="usage-rights-cta"
                onClick={onActionClick}
                className="dg-btn dg-btn-secondary"
              >
                <span>Protect your rights</span>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
