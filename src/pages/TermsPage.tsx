import React from 'react';
import { FileText, CreditCard, RefreshCw, AlertTriangle, ShieldCheck, Scale, XCircle } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const TermsPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/terms"
      badgeText="Contractual Terms"
      title="Terms of Service"
      lastUpdated="September 25, 2026"
      summaryText="These Terms of Service govern your access to and use of DealGuard, including our subscription plans, contract analysis tools, deal management features, and acceptable use conditions."
    >
      {/* 1. Acceptance of Terms */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-400" />
          1. Acceptance of Terms
        </h2>
        <p>
          By creating an account, accessing DealGuard, uploading any document, or subscribing to DealGuard Pro, you agree to be legally bound by these Terms of Service ("Terms") and our <Link to="/privacy" className="text-white underline">Privacy Policy</Link>. If you do not agree to these Terms, you must immediately discontinue use of DealGuard.
        </p>
      </section>

      {/* 2. Description of the Service */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
          2. Description of the Service
        </h2>
        <p>
          DealGuard provides cloud-based software tools for digital creators, influencers, talent agents, and creative freelancers to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
          <li>Record, organize, and monitor brand collaboration agreements and pipeline stages.</li>
          <li>Track agreed deliverables, scheduled publication dates, and invoice payment statuses.</li>
          <li>Monitor content licensing and usage rights expiration windows (e.g., 30-day, 90-day, perpetual whitelisting).</li>
          <li>Generate follow-up reminder messages for pending deliverables and overdue brand invoices.</li>
          <li>Upload PDF contracts and leverage artificial intelligence to parse and summarize contractual clauses.</li>
        </ul>
      </section>

      {/* 3. CRITICAL: No Legal Advice Disclaimer */}
      <section className="space-y-3">
        <div className="p-4 rounded-xl bg-amber-500/[0.08] border border-amber-500/30 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            3. Non-Legal Advice & AI Contract Analysis Disclaimer
          </h2>
          <p className="text-zinc-200">
            <strong className="text-white">DealGuard is not a law firm, attorney, or legal services provider.</strong> DealGuard does not render legal advice, formal contract drafting, legal representation, or legal opinions.
          </p>
          <ul className="list-disc pl-4 space-y-1 text-zinc-300">
            <li>No attorney-client relationship is created through your use of DealGuard or its contract analysis tools.</li>
            <li>Our Contract & Terms Checker utilizes artificial intelligence to scan text and highlight common terms. AI outputs may contain inaccuracies, omissions, or misinterpretations of complex legal language.</li>
            <li>You are solely responsible for thoroughly reading and evaluating every contract prior to executing or signing it. For binding agreements, always consult with a qualified attorney licensed in your jurisdiction.</li>
          </ul>
        </div>
      </section>

      {/* 4. Creator-Brand Deal Relationship */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Scale className="w-4 h-4 text-purple-400" />
          4. Independence of Creator-Brand Deals
        </h2>
        <p>
          DealGuard is strictly a productivity and organizational software platform. <strong className="text-white">DealGuard is not a party to any contract, sponsorship agreement, or commercial deal</strong> negotiated between you and any brand, sponsor, agency, or third party.
        </p>
        <p>
          DealGuard assumes zero responsibility or liability for:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
          <li>Non-payment, delayed payments, or bad-faith negotiations by brands or agencies.</li>
          <li>Disputes concerning content deliverables, creative revisions, or performance metrics.</li>
          <li>Unauthorized or extended commercial usage of your likeness, video, or content by third parties beyond agreed windows.</li>
        </ul>
      </section>

      {/* 5. Subscriptions, 7-Day Free Trial & Pricing */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-emerald-400" />
          5. Subscriptions, 7-Day Free Trial & Mandates
        </h2>
        <p>
          DealGuard Pro is offered as a recurring subscription service on monthly (₹399/month) or annual (₹3,599/year) billing cycles.
        </p>
        <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/[0.08] space-y-2 text-xs text-zinc-300">
          <p>
            <strong className="text-white">7-Day Free Trial:</strong> First-time subscribers are entitled to a 7-day complimentary free trial upon setting up recurring payment mandate details through our payment partner, Razorpay.
          </p>
          <p>
            <strong className="text-white">₹5 Refundable Authorization Hold:</strong> A temporary ₹5 authorization charge is placed by your bank or payment provider to authenticate your payment method. This ₹5 amount is automatically released or refunded to your account within 24 to 48 hours according to banking rules.
          </p>
          <p>
            <strong className="text-white">Automatic Renewal:</strong> Unless you cancel before the end of the 7-day trial period, your subscription will automatically convert into a paid recurring plan at the selected frequency.
          </p>
        </div>
      </section>

      {/* 6. Cancellation & Refund Terms */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-amber-400" />
          6. Cancellation & Refunds
        </h2>
        <p>
          You may cancel your subscription at any time directly through your account Settings or by emailing <a href="mailto:billing@dealguard.app" className="text-amber-400 underline">billing@dealguard.app</a>.
        </p>
        <p>
          Upon cancellation, your subscription will not renew at the next billing cycle. You will retain full access to DealGuard Pro until the conclusion of your current paid billing period. Full details are outlined in our dedicated <Link to="/refund-policy" className="text-white underline">Refund & Cancellation Policy</Link>.
        </p>
      </section>

      {/* 7. User Content & Intellectual Property */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight">
          7. Intellectual Property & User Content
        </h2>
        <p>
          <strong className="text-white">You own your data:</strong> You retain complete ownership of all brand contracts, rate cards, invoice records, deliverables, and personal media uploaded to DealGuard. You grant DealGuard only a limited, non-exclusive license to process and display this content to operate your workspace.
        </p>
        <p>
          DealGuard owns all proprietary rights, copyright, and trademarks in the DealGuard platform, software, codebase, design, UI, and branding. See our <Link to="/copyright" className="text-white underline">Copyright & IP Policy</Link> for full specifics.
        </p>
      </section>

      {/* 8. Prohibited Conduct */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <XCircle className="w-4 h-4 text-rose-400" />
          8. Prohibited Activities
        </h2>
        <p>
          You agree not to misuse DealGuard. Prohibited conduct includes uploading malware, attacking or scraping our APIs, attempting to circumvent paywalls or Row Level Security policies, or uploading infringing or unlawful content. See our <Link to="/acceptable-use" className="text-white underline">Acceptable Use Policy</Link>.
        </p>
      </section>

      {/* 9. Warranty Disclaimer & Limitation of Liability */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight">
          9. Limitation of Liability & "As-Is" Warranty
        </h2>
        <p>
          DEALGUARD IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED. TO THE MAXIMUM EXTENT PERMITTED BY LAW, DEALGUARD AND ITS AFFILIATES SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOSS OF PROFITS, DATA, OR BRAND OPPORTUNITIES. OUR AGGREGATE LIABILITY SHALL NOT EXCEED THE TOTAL FEES PAID BY YOU TO DEALGUARD IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
        </p>
      </section>

      {/* 10. Governing Law & Contact */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight">
          10. Governing Law & Questions
        </h2>
        <p>
          These Terms are governed by applicable commercial laws. Inquiries concerning these Terms of Service should be directed to{' '}
          <a href="mailto:legal@dealguard.app" className="text-amber-400 underline font-mono">
            legal@dealguard.app
          </a>{' '}
          or via our <Link to="/legal-contact" className="text-white underline">Legal Contact Page</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
