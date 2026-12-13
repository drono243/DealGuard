import React from 'react';
import { AlertTriangle, Scale, ShieldAlert, Cpu, DollarSign, FileCheck2 } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const DisclaimerPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/disclaimer"
      badgeText="Legal & AI Disclaimers"
      title="Disclaimer & Non-Legal Advice Notice"
      lastUpdated="September 25, 2026"
      summaryText="DealGuard is an organizational workflow application for content creators. We do not provide legal counsel, attorney representation, tax advice, or financial guarantees."
    >
      {/* 1. General Statement */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Scale className="w-4 h-4 text-emerald-400" />
          1. General Software Platform Disclaimer
        </h2>
        <p>
          The information, automated notifications, calculations, and templates provided through DealGuard (the "Service") are intended strictly for general organizational and productivity purposes. DealGuard is not a legal practice, law firm, attorney referral network, or accounting consultancy.
        </p>
      </section>

      {/* 2. NO LEGAL ADVICE - CRITICAL */}
      <section className="space-y-3">
        <div className="p-5 rounded-xl bg-amber-500/[0.08] border border-amber-500/30 space-y-3">
          <h2 className="text-base font-semibold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            2. No Legal Advice & No Attorney-Client Relationship
          </h2>
          <p className="text-xs text-zinc-200 leading-relaxed">
            <strong className="text-white">UNDER NO CIRCUMSTANCES DOES DEALGUARD PROVIDE LEGAL ADVICE.</strong> Any content, summaries, checklists, or contract clause annotations displayed within DealGuard do not constitute legal advice, legal interpretation, or professional representation.
          </p>
          <ul className="list-disc pl-4 space-y-1.5 text-xs text-zinc-300">
            <li>Your use of DealGuard does not establish an attorney-client relationship between you and DealGuard, its operators, employees, or developers.</li>
            <li>Information presented through the software cannot and should not be used as a substitute for competent legal counsel licensed in your country, state, or jurisdiction.</li>
            <li>You should never execute, amend, or terminate any legally binding sponsorship agreement, talent contract, non-disclosure agreement, or licensing agreement without conducting your own independent review and consulting with a qualified attorney.</li>
          </ul>
        </div>
      </section>

      {/* 3. AI Contract Analysis Limitations */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          3. Artificial Intelligence & Automated Analysis Limitations
        </h2>
        <p>
          DealGuard utilizes artificial intelligence, large language models, and heuristic algorithms in its Contract & Terms Checker and PDF text extractor:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-zinc-300">
          <li>
            <strong className="text-white">No Guarantee of Completeness:</strong> Automated contract analysis may fail to detect subtle, buried, or interrelated clauses. The absence of a flagged risk does NOT mean a contract is safe, fair, or favorable.
          </li>
          <li>
            <strong className="text-white">Potential Inaccuracies:</strong> AI summaries may misinterpret jurisdiction-specific legal terms, indemnity standards, non-compete clauses, or moral turpitude stipulations.
          </li>
          <li>
            <strong className="text-white">Informational Aid Only:</strong> The AI features are provided as a preliminary organizational aid to help creators quickly locate relevant sections (e.g. usage terms, payment dates) and are not a legal audit.
          </li>
        </ul>
      </section>

      {/* 4. Brand Deal Outcomes & Non-Payment */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          4. Brand Deal Outcomes, Payment Visibility &amp; Recovery Disclaimer
        </h2>
        <p>
          DealGuard provides invoice tracking visibility, customizable reminder settings, follow-up draft templates, and milestone dashboards:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
          <li>DealGuard is <strong className="text-white">not a collection agency or escrow service</strong> and cannot compel brands, sponsors, or talent management agencies to pay invoices on time or at all.</li>
          <li>DealGuard does not verify the solvency, creditworthiness, or legal identity of brands that creators choose to do business with.</li>
          <li>Follow-up email and DM templates are prepared as courtesy drafts for you to review and send. You remain solely responsible for all correspondence sent to your commercial partners.</li>
        </ul>
      </section>

      {/* 5. Financial & Tax Information */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-emerald-400" />
          5. Financial & Tax Guidance Disclaimer
        </h2>
        <p>
          Any revenue calculations, milestone graphs, or overdue invoice summaries generated by DealGuard are calculated directly from user-entered figures for basic internal bookkeeping. DealGuard does not provide Certified Public Accountant (CPA) services, tax filing services, or certified bookkeeping. Always consult a licensed tax advisor or certified accountant for financial compliance.
        </p>
      </section>

      {/* 6. "As Is" Warranty */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-sky-400" />
          6. "As-Is" Service Provision
        </h2>
        <p>
          DealGuard makes no warranties, express or implied, regarding the uptime, accuracy, suitability, or fitness of the software for any specific legal or financial purpose. To the fullest extent permitted by applicable law, DealGuard disclaims all liability resulting from your reliance on automated contract summaries or deal tracking calculations.
        </p>
        <p className="text-xs text-zinc-400">
          For legal inquiries regarding this disclaimer, contact <a href="mailto:legal@dealguard.app" className="text-amber-400 underline">legal@dealguard.app</a> or visit our <Link to="/legal-contact" className="text-white underline">Legal Contact Page</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
