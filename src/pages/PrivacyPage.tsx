import React from 'react';
import { Eye, Database, ShieldCheck, Globe, Cpu, Key, Trash2, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const PrivacyPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/privacy"
      badgeText="Data Protection & Privacy"
      title="Privacy Policy"
      lastUpdated="September 25, 2026"
      summaryText="This Privacy Policy details how DealGuard collects, protects, processes, and respects creator data, including brand contracts, deal terms, payment records, and AI analysis inputs."
    >
      {/* 1. Overview & Commitment */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Eye className="w-4 h-4 text-[var(--accent)]" />
          1. Overview &amp; Commitment to Creator Privacy
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard ("we", "our", or "us") provides a software platform designed specifically for digital creators, influencers, talent managers, and independent contractors to organize brand sponsorships, track deliverables, monitor payment schedules, and analyze contract terms.
        </p>
        <p className="text-[var(--text-secondary)]">
          We know that your deal terms, brand contracts, rate cards, and financial figures are highly sensitive commercial assets. DealGuard is built on the principle that <strong className="text-[var(--text-primary)] font-semibold">your deal data belongs to you</strong>. We do not sell, rent, or monetize your commercial data or use it to negotiate against you.
        </p>
      </section>

      {/* 2. Information We Collect */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Database className="w-4 h-4 text-[var(--accent)]" />
          2. Information We Collect
        </h2>
        <p className="text-[var(--text-secondary)]">
          We collect only information necessary to deliver, authenticate, and improve DealGuard’s features:
        </p>
        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">A. Account &amp; Profile Information</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              When you create an account, we collect your name, email address, password hash, and authentication credentials. If you register or authenticate via Google OAuth, we receive your verified Google email and primary name as authorized by your Google profile.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">B. Deal &amp; Commercial Information</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Information you manually input or track within your workspace, including brand/client names, deal scope, agreed deliverables (e.g., YouTube video, Instagram Reel, TikTok post), compensation amounts, invoice dates, payment status, usage-rights licensing periods, exclusivity requirements, and custom notes.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">C. Uploaded Contracts &amp; Documents (PDFs)</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              When you use our Contract &amp; Terms Checker, you may upload PDF contract files (up to 20 MB) or paste contract text directly. We extract the raw text in temporary server memory solely to analyze clauses, identify payment milestones, and flag potential licensing or liability clauses.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">D. Billing &amp; Subscription Data</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              When you subscribe to DealGuard Pro or start a 7-day free trial, payments and recurring mandates are processed securely by our certified payment gateway partner, <strong className="text-[var(--text-primary)] font-semibold">Razorpay</strong>. DealGuard stores transaction IDs, mandate status, and subscription tier. DealGuard never receives or stores your full credit card number, debit card PIN, or CVV.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">E. Device, Technical &amp; Diagnostic Logs</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Standard technical information including your IP address, browser type and version, operating system, referrer URL, timestamps, and error logs required for platform security, debugging, and preventing denial-of-service attempts.
            </p>
          </div>
        </div>
      </section>

      {/* 3. AI Analysis & Processing */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[var(--accent)]" />
          3. AI Processing &amp; Google Gemini API Disclosure
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard uses the <strong className="text-[var(--text-primary)] font-semibold">Google Gemini API</strong> (operated by <strong className="text-[var(--text-primary)] font-semibold">Google LLC</strong>) to power AI-assisted Contract &amp; Terms Analysis and Content Intelligence features. When you submit contract text, extracted PDF text, or content analysis inputs:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-[var(--text-secondary)]">
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Server-Side TLS Transmission:</strong> Prompts and extracted contract text are transmitted solely from DealGuard&rsquo;s backend servers to the Google Gemini API over encrypted TLS connections; your API key is never exposed to browsers.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Paid API Tier Terms (Production):</strong> When DealGuard operates on a billed Google Cloud / Gemini API Paid Tier, Google does <span className="underline font-medium text-[var(--text-primary)]">not</span> use your prompts, contract clauses, or responses to train or improve Google models, and retains inputs/outputs only transiently as required for abuse monitoring, safety enforcement, and legal compliance under Google&rsquo;s Paid Services terms.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Unpaid / Free Tier Notice (Non-Billed Environments):</strong> If an evaluation or development deployment uses an unpaid Google Gemini API tier (outside the EEA, UK, and Switzerland), Google&rsquo;s Unpaid Services terms permit Google to retain prompts and outputs and use them&mdash;including human review&mdash;to improve Google products and AI models. Do not submit sensitive, confidential, or regulated personal information when testing in an unpaid environment.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">DealGuard Storage Control:</strong> DealGuard itself does not sell your contract text or use it to train DealGuard-owned models; your saved deal records remain isolated to your authenticated workspace.
          </li>
        </ul>
      </section>

      {/* 4. How We Use Information */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Key className="w-4 h-4 text-[var(--accent)]" />
          4. How We Use Your Information
        </h2>
        <p className="text-[var(--text-secondary)]">
          We use collected information strictly for operational and functional purposes:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>Authenticating your login sessions and verifying user identities.</li>
          <li>Providing deal pipeline tracking, overdue invoice alerts, and usage rights expiration counters.</li>
          <li>Extracting contract terms from user-uploaded PDFs and rendering summary breakdowns.</li>
          <li>Facilitating recurring subscription renewals, trial authorizations, and invoice billing via Razorpay.</li>
          <li>Detecting, investigating, and preventing fraudulent transactions, abuse, or unauthorized system access.</li>
          <li>Providing prompt customer support and responding to technical or billing requests.</li>
        </ul>
      </section>

      {/* 5. Third-Party Service Providers */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Globe className="w-4 h-4 text-[var(--accent)]" />
          5. Third-Party Infrastructure &amp; Subprocessors
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard relies on established cloud, database, payment, and AI service providers:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
            <p className="font-semibold text-[var(--text-primary)] mb-1">Supabase</p>
            <p className="text-[var(--text-secondary)]">PostgreSQL database hosting, user authentication, and Row Level Security (RLS) enforcement.</p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
            <p className="font-semibold text-[var(--text-primary)] mb-1">Razorpay</p>
            <p className="text-[var(--text-secondary)]">Hosted payment checkout, UPI/card mandates, and recurring subscription billing.</p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
            <p className="font-semibold text-[var(--text-primary)] mb-1">Google Gemini API (Google LLC)</p>
            <p className="text-[var(--text-secondary)]">Language model processing for contract term checks, deal field extraction, and creator content analysis, subject to Google&rsquo;s Gemini API Data Terms.</p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
            <p className="font-semibold text-[var(--text-primary)] mb-1">Vercel</p>
            <p className="text-[var(--text-secondary)]">Application hosting, HTTPS/TLS edge transport encryption, and serverless API execution.</p>
          </div>
        </div>
      </section>

      {/* 6. Security & Data Protection */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
          6. Security &amp; Row-Level Data Isolation
        </h2>
        <p className="text-[var(--text-secondary)]">
          We implement clear technical safeguards for your creator workspace:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Strict Row Level Security (RLS):</strong> Every deal, invoice, and deliverable record in PostgreSQL is isolated by authenticated user ID so other users cannot query or view your records.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">HTTPS Encryption &amp; Provider-Managed Storage Encryption:</strong> Browser-to-server traffic uses HTTPS/TLS transport encryption, and database storage is protected with cloud provider-managed encryption at rest.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Ephemeral In-Memory PDF Extraction:</strong> Uploaded PDF contract files are parsed in temporary server memory to extract plain text and are discarded immediately after extraction rather than stored as raw files in DealGuard.
          </li>
        </ul>
      </section>

      {/* 7. Data Retention & Deletion */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Trash2 className="w-4 h-4 text-[var(--danger-text)]" />
          7. Data Retention, Export &amp; Self-Service Deletion
        </h2>
        <p className="text-[var(--text-secondary)]">
          We retain your account and deal information while your account remains open. You have direct self-service control over your data:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>You can export your deal records (CSV or JSON) and edit or delete individual deals directly inside the workspace at any time.</li>
          <li>You can permanently delete your entire account directly inside <strong className="text-[var(--text-primary)] font-semibold">Settings → Danger Zone → Delete Account</strong>. Self-service deletion immediately cancels any active recurring Razorpay subscription, removes your deals, profile, and subscription records from our database, and deletes your login identity.</li>
          <li>You may also reach <a href="mailto:privacy@dealguard.app" className="text-[var(--accent)] underline">privacy@dealguard.app</a> for privacy assistance; encrypted infrastructure snapshots age out within 30 days.</li>
        </ul>
      </section>

      {/* 8. User Rights & Contact */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-[var(--accent)]" />
          8. Your Rights &amp; Privacy Inquiries
        </h2>
        <p className="text-[var(--text-secondary)]">
          Depending on your jurisdiction (such as GDPR in Europe or CCPA/CPRA in the United States), you have the right to access, rectify, port, or erase personal data held by DealGuard, as well as the right to lodge a complaint with a supervisory authority.
        </p>
        <p className="text-[var(--text-secondary)]">
          For any privacy inquiries or to exercise your rights, please reach out to our privacy officer at{' '}
          <a href="mailto:privacy@dealguard.app" className="text-[var(--accent)] underline font-medium">
            privacy@dealguard.app
          </a>{' '}
          or visit our <Link to="/legal-contact" className="text-[var(--text-primary)] font-medium underline">Legal Contact Directory</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
