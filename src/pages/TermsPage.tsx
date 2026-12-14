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
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--accent)]" />
          1. Acceptance of Terms
        </h2>
        <p className="text-[var(--text-secondary)]">
          By creating an account, accessing DealGuard, uploading any document, or subscribing to DealGuard Pro, you agree to be legally bound by these Terms of Service ("Terms") and our <Link to="/privacy" className="text-[var(--text-primary)] font-medium underline">Privacy Policy</Link>. If you do not agree to these Terms, you must immediately discontinue use of DealGuard.
        </p>
      </section>

      {/* 2. Description of the Service */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
          2. Description of the Service
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard provides cloud-based software tools for digital creators, influencers, talent agents, and creative freelancers to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>Record, organize, and monitor brand collaboration agreements, lifecycle stages, and closure history.</li>
          <li>Track agreed deliverables, scheduled publication dates, and invoice payment visibility (DealGuard assists with visibility and follow-up preparation—it does not process brand payouts or collect funds on your behalf).</li>
          <li>Monitor content licensing and usage rights expiration windows (e.g., 30-day, 90-day, perpetual whitelisting).</li>
          <li>Prepare customizable follow-up reminder drafts for pending deliverables and overdue brand invoices.</li>
          <li>Upload PDF contracts or text and use artificial intelligence to extract and compare clauses alongside original wording.</li>
        </ul>
      </section>

      {/* 3. CRITICAL: No Legal Advice Disclaimer */}
      <section className="space-y-3">
        <div className="p-5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] space-y-2.5 text-[13px]">
          <h2 className="text-[15px] font-semibold text-[var(--warning-text)] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            3. Non-Legal Advice &amp; AI Contract Analysis Disclaimer
          </h2>
          <p className="text-[var(--text-primary)]">
            <strong className="font-semibold">DealGuard is not a law firm, attorney, or legal services provider.</strong> DealGuard does not render legal advice, formal contract drafting, legal representation, or legal opinions.
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
            <li>No attorney-client relationship is created through your use of DealGuard or its contract analysis tools.</li>
            <li>Our Contract &amp; Terms Checker utilizes artificial intelligence to scan text and highlight common terms. AI outputs may contain inaccuracies, omissions, or misinterpretations of complex legal language.</li>
            <li>You are solely responsible for thoroughly reading and evaluating every contract prior to executing or signing it. For binding agreements, always consult with a qualified attorney licensed in your jurisdiction.</li>
          </ul>
        </div>
      </section>

      {/* 4. Creator-Brand Deal Relationship */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Scale className="w-4 h-4 text-[var(--accent)]" />
          4. Independence of Creator-Brand Deals
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard is strictly a productivity and organizational software platform. <strong className="text-[var(--text-primary)] font-semibold">DealGuard is not a party to any contract, sponsorship agreement, or commercial deal</strong> negotiated between you and any brand, sponsor, agency, or third party.
        </p>
        <p className="text-[var(--text-secondary)]">
          DealGuard assumes zero responsibility or liability for:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>Non-payment, delayed payments, or bad-faith negotiations by brands or agencies.</li>
          <li>Disputes concerning content deliverables, creative revisions, or performance metrics.</li>
          <li>Unauthorized or extended commercial usage of your likeness, video, or content by third parties beyond agreed windows.</li>
        </ul>
      </section>

      {/* 5. Subscriptions, 7-Day Free Trial & Pricing */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[var(--accent)]" />
          5. Cardless 7-Day Free Trial &amp; Paid Subscriptions
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard offers a two-stage flow so creators never face surprise charges:
        </p>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px] text-[var(--text-secondary)]">
          <p>
            <strong className="text-[var(--text-primary)] font-semibold">1. Cardless 7-Day Free Trial:</strong> First-time users receive 7 days of full workspace access with <strong>no credit card or payment mandate required</strong>. The trial charges ₹0 and <strong>does not automatically convert or auto-bill</strong> when the 7 days end.
          </p>
          <p>
            <strong className="text-[var(--text-primary)] font-semibold">2. Voluntary Paid Plans (Monthly or Annual):</strong> If you choose to subscribe to DealGuard Pro, you may select either the <strong className="text-[var(--text-primary)] font-semibold">Monthly Plan (₹399/month)</strong> or the <strong className="text-[var(--text-primary)] font-semibold">Annual Plan (₹3,599/year)</strong> through Razorpay. Paid plans renew automatically at your chosen billing interval until cancelled.
          </p>
          <p>
            <strong className="text-[var(--text-primary)] font-semibold">3. ₹5 Refundable Mandate Verification Hold (Paid Checkout Only):</strong> Only when setting up a voluntary paid recurring mandate through Razorpay, your bank or UPI provider may place a temporary ₹5 authorization check to verify your payment method. This ₹5 hold is automatically reversed or refunded according to banking clearing timelines (typically 24–48 hours).
          </p>
        </div>
      </section>

      {/* 6. Cancellation & Refund Terms */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-[var(--accent)]" />
          6. Cancellation, Post-Cancellation Export &amp; Refunds
        </h2>
        <p className="text-[var(--text-secondary)]">
          You may cancel immediately with 1 click inside <strong className="text-[var(--text-primary)] font-semibold">Settings → Subscription &amp; Plan</strong> (which stops future Razorpay renewals right away). Alternatively, you may email <a href="mailto:billing@dealguard.app" className="text-[var(--accent)] underline">billing@dealguard.app</a>; emailed cancellation requests take up to 24 business hours to process, so please send email requests at least 24–48 hours before your renewal date.
        </p>
        <p className="text-[var(--text-secondary)]">
          Upon cancellation, you retain full DealGuard Pro access until the end of your current paid period. Afterward, your account will not renew and your saved deal records remain downloadable as CSV or JSON anytime. You may also delete your account permanently in Settings. Full details are outlined in our <Link to="/refund-policy" className="text-[var(--text-primary)] font-medium underline">Refund &amp; Cancellation Policy</Link>.
        </p>
      </section>

      {/* 7. User Content & Intellectual Property */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
          7. Intellectual Property &amp; User Content
        </h2>
        <p className="text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)] font-semibold">You own your data:</strong> You retain complete ownership of all brand contracts, rate cards, invoice records, deliverables, and personal media uploaded to DealGuard. You grant DealGuard only a limited, non-exclusive license to process and display this content to operate your workspace.
        </p>
        <p className="text-[var(--text-secondary)]">
          DealGuard owns all proprietary rights, copyright, and trademarks in the DealGuard platform, software, codebase, design, UI, and branding. See our <Link to="/copyright" className="text-[var(--text-primary)] font-medium underline">Copyright &amp; IP Policy</Link> for full specifics.
        </p>
      </section>

      {/* 8. Prohibited Conduct */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <XCircle className="w-4 h-4 text-[var(--danger-text)]" />
          8. Prohibited Activities
        </h2>
        <p className="text-[var(--text-secondary)]">
          You agree not to misuse DealGuard. Prohibited conduct includes uploading malware, attacking or scraping our APIs, attempting to circumvent paywalls or Row Level Security policies, or uploading infringing or unlawful content. See our <Link to="/acceptable-use" className="text-[var(--text-primary)] font-medium underline">Acceptable Use Policy</Link>.
        </p>
      </section>

      {/* 9. Warranty Disclaimer & Limitation of Liability */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
          9. Limitation of Liability &amp; "As-Is" Warranty
        </h2>
        <p className="text-[var(--text-secondary)]">
          DEALGUARD IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED. TO THE MAXIMUM EXTENT PERMITTED BY LAW, DEALGUARD AND ITS AFFILIATES SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOSS OF PROFITS, DATA, OR BRAND OPPORTUNITIES. OUR AGGREGATE LIABILITY SHALL NOT EXCEED THE TOTAL FEES PAID BY YOU TO DEALGUARD IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
        </p>
      </section>

      {/* 10. Governing Law & Contact */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
          10. Governing Law &amp; Questions
        </h2>
        <p className="text-[var(--text-secondary)]">
          These Terms are governed by applicable commercial laws. Inquiries concerning these Terms of Service should be directed to{' '}
          <a href="mailto:legal@dealguard.app" className="text-[var(--accent)] underline font-medium">
            legal@dealguard.app
          </a>{' '}
          or via our <Link to="/legal-contact" className="text-[var(--text-primary)] font-medium underline">Legal Contact Page</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
