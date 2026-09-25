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
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Building2 className="w-4 h-4 text-emerald-400" />
          1. Legal Entity & Headquarters
        </h2>
        <div className="p-4 rounded-xl bg-zinc-900/70 border border-white/[0.08] space-y-2 text-xs text-zinc-300">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>DealGuard Inc.</span>
          </div>
          <p>
            Creator Deal Management, Invoice Tracking & Contract Analysis Technologies
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-zinc-400 font-mono text-[11px]">
            <div>Primary Domain: <span className="text-zinc-200">dealguard-livid.vercel.app</span></div>
            <div>Operational Status: <span className="text-emerald-400">Active</span></div>
          </div>
        </div>
      </section>

      {/* 2. Direct Department Contacts */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-indigo-400" />
          2. Department Directory
        </h2>
        <p className="text-xs text-zinc-400">
          To ensure rapid routing and resolution, please direct your inquiry to the corresponding specialized inbox:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* General Legal */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">General Legal & Terms</p>
              <p className="text-zinc-400 text-[11px]">Terms of Service interpretation, legal notices, and corporate affairs.</p>
            </div>
            <a
              href="mailto:legal@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>legal@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Privacy & GDPR */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">Privacy & Data Requests</p>
              <p className="text-zinc-400 text-[11px]">Data access, GDPR/CCPA requests, account deletion, and data scrubbing.</p>
            </div>
            <a
              href="mailto:privacy@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>privacy@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Billing & Subscriptions */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">Billing & Mandates</p>
              <p className="text-zinc-400 text-[11px]">Refunds, cancellations, Razorpay invoice questions, and trial holds.</p>
            </div>
            <a
              href="mailto:billing@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>billing@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Copyright & DMCA */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">Copyright & DMCA</p>
              <p className="text-zinc-400 text-[11px]">Infringement notices, DMCA takedown requests, and trademark claims.</p>
            </div>
            <a
              href="mailto:copyright@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>copyright@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Security & Abuse */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">Security & Platform Abuse</p>
              <p className="text-zinc-400 text-[11px]">Vulnerability disclosure, malicious upload reports, and account compromises.</p>
            </div>
            <a
              href="mailto:abuse@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>abuse@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* General Customer Support */}
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1.5 flex flex-col justify-between">
            <div>
              <p className="font-semibold text-white text-sm">General Creator Support</p>
              <p className="text-zinc-400 text-[11px]">Product questions, feature requests, and deal workspace assistance.</p>
            </div>
            <a
              href="mailto:support@dealguard.app"
              className="inline-flex items-center gap-1 font-mono text-amber-400 hover:text-amber-300 text-xs mt-2"
            >
              <span>support@dealguard.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </section>

      {/* 3. Expected Response Times */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400" />
          3. Response Times & SLAs
        </h2>
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.06] text-xs space-y-2 text-zinc-300">
          <p>
            We review and prioritize inquiries based on legal urgency:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-zinc-400">
            <li><strong className="text-zinc-200">Billing & Cancellation Inquiries:</strong> Typically resolved within 24 business hours.</li>
            <li><strong className="text-zinc-200">Security & Vulnerability Reports:</strong> Initial acknowledgement within 12 hours.</li>
            <li><strong className="text-zinc-200">Formal Legal & DMCA Notices:</strong> Processed within 1 to 2 business days.</li>
            <li><strong className="text-zinc-200">Data Deletion & GDPR Requests:</strong> Handled within 30 calendar days as required by law.</li>
          </ul>
        </div>
      </section>

      {/* 4. Complete Policy Index */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight">
          4. DealGuard Legal Documentation Index
        </h2>
        <p className="text-xs text-zinc-400">
          Browse the complete documentation library:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {LEGAL_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                className="p-3 rounded-lg bg-zinc-900/70 hover:bg-zinc-800/80 border border-white/[0.06] hover:border-white/[0.12] transition-colors flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded bg-zinc-800 flex items-center justify-center text-zinc-400 group-hover:text-amber-400 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-medium text-white group-hover:text-amber-300 transition-colors">
                      {tab.label}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {tab.description}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors" />
              </Link>
            );
          })}
        </div>
      </section>
    </LegalLayout>
  );
};
