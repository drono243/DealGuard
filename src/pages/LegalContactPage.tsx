import React from 'react';
import { Mail, Clock, Building2, ShieldCheck, ArrowRight, ExternalLink } from 'lucide-react';
import { LegalLayout, LEGAL_TABS } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const LegalContactPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/legal-contact"
      badgeText="Legal Department & Contact"
      title="Legal Directory & Contact Information"
      lastUpdated="September 25, 2026"
      summaryText="Direct contact directory for DealGuard legal, privacy compliance, copyright notices, billing inquiries, and law enforcement requests."
    >
      {/* 1. Entity Information */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[var(--accent)]" />
          1. Legal Entity &amp; Headquarters
        </h2>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 text-[13px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-[15px]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
            <span>DealGuard Inc.</span>
          </div>
          <p>
            Creator Deal Management, Invoice Tracking &amp; Contract Analysis Technologies
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-[var(--text-muted)] text-[12px]">
            <div>Primary Domain: <span className="text-[var(--text-primary)] font-medium">dealguard-livid.vercel.app</span></div>
            <div>Operational Status: <span className="text-[var(--success-text)] font-medium">Active</span></div>
          </div>
        </div>
      </section>

      {/* 2. Direct Department Contacts */}
      <section className="space-y-4">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-[var(--accent)]" />
          2. Department Directory
        </h2>
        <p className="text-[13px] text-[var(--text-secondary)]">
          To ensure rapid routing and resolution, please direct your inquiry to the corresponding specialized inbox:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">General Legal &amp; Terms</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Terms of Service interpretation, legal notices, and corporate affairs.</p>
            </div>
            <a
              href="mailto:legal@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>legal@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">Privacy &amp; Data Requests</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Data access, GDPR/CCPA requests, account deletion, and data scrubbing.</p>
            </div>
            <a
              href="mailto:privacy@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>privacy@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">Billing &amp; Mandates</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Refunds, cancellations, Razorpay invoice questions, and trial holds.</p>
            </div>
            <a
              href="mailto:billing@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>billing@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">Copyright &amp; DMCA</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Infringement notices, DMCA takedown requests, and trademark claims.</p>
            </div>
            <a
              href="mailto:copyright@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>copyright@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">Security &amp; Platform Abuse</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Vulnerability disclosure, malicious upload reports, and account compromises.</p>
            </div>
            <a
              href="mailto:abuse@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>abuse@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-[var(--text-primary)] text-[14px]">General Creator Support</p>
              <p className="text-[var(--text-secondary)] text-[12px] mt-0.5">Product questions, feature requests, and deal workspace assistance.</p>
            </div>
            <a
              href="mailto:support@dealguard.app"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] text-[13px]"
            >
              <span>support@dealguard.app</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 3. Expected Response Times */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--accent)]" />
          3. Response Times &amp; SLAs
        </h2>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px] space-y-2 text-[var(--text-secondary)]">
          <p>
            We review and prioritize inquiries based on legal urgency:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong className="text-[var(--text-primary)] font-semibold">Billing &amp; Cancellation Inquiries:</strong> Typically resolved within 24 business hours.</li>
            <li><strong className="text-[var(--text-primary)] font-semibold">Security &amp; Vulnerability Reports:</strong> Initial acknowledgement within 12 hours.</li>
            <li><strong className="text-[var(--text-primary)] font-semibold">Formal Legal &amp; DMCA Notices:</strong> Processed within 1 to 2 business days.</li>
            <li><strong className="text-[var(--text-primary)] font-semibold">Data Deletion &amp; GDPR Requests:</strong> Handled within 30 calendar days as required by law.</li>
          </ul>
        </div>
      </section>

      {/* 4. Complete Policy Index */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
          4. DealGuard Legal Documentation Index
        </h2>
        <p className="text-[13px] text-[var(--text-secondary)]">
          Browse the complete documentation library:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
          {LEGAL_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] hover:border-[var(--border-strong)] border border-[var(--border)] transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {tab.label}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {tab.description}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>
    </LegalLayout>
  );
};
