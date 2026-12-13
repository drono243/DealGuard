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
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Eye className="w-4 h-4 text-emerald-400" />
          1. Overview & Commitment to Creator Privacy
        </h2>
        <p>
          DealGuard ("we", "our", or "us") provides a software platform designed specifically for digital creators, influencers, talent managers, and independent contractors to organize brand sponsorships, track deliverables, monitor payment schedules, and analyze contract terms.
        </p>
        <p>
          We know that your deal terms, brand contracts, rate cards, and financial figures are highly sensitive commercial assets. DealGuard is built on the principle that <strong className="text-white">your deal data belongs to you</strong>. We do not sell, rent, or monetize your commercial data or use it to negotiate against you.
        </p>
      </section>

      {/* 2. Information We Collect */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-400" />
          2. Information We Collect
        </h2>
        <p>
          We collect only information necessary to deliver, authenticate, and improve DealGuard’s features:
        </p>
        <div className="space-y-3">
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">A. Account & Profile Information</h3>
            <p className="text-xs text-zinc-300">
              When you create an account, we collect your name, email address, password hash, and authentication credentials. If you register or authenticate via Google OAuth, we receive your verified Google email and primary name as authorized by your Google profile.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">B. Deal & Commercial Information</h3>
            <p className="text-xs text-zinc-300">
              Information you manually input or track within your workspace, including brand/client names, deal scope, agreed deliverables (e.g., YouTube video, Instagram Reel, TikTok post), compensation amounts, invoice dates, payment status, usage-rights licensing periods, exclusivity requirements, and custom notes.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">C. Uploaded Contracts & Documents (PDFs)</h3>
            <p className="text-xs text-zinc-300">
              When you use our Contract & Terms Checker, you may upload PDF contract files (up to 20 MB) or paste contract text directly. We extract the raw text in temporary server memory solely to analyze clauses, identify payment milestones, and flag potential licensing or liability clauses.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">D. Billing & Subscription Data</h3>
            <p className="text-xs text-zinc-300">
              When you subscribe to DealGuard Pro or start a 7-day free trial, payments and recurring mandates are processed securely by our certified payment gateway partner, <strong className="text-white">Razorpay</strong>. DealGuard stores transaction IDs, mandate status, and subscription tier. DealGuard never receives or stores your full credit card number, debit card PIN, or CVV.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">E. Device, Technical & Diagnostic Logs</h3>
            <p className="text-xs text-zinc-300">
              Standard technical information including your IP address, browser type and version, operating system, referrer URL, timestamps, and error logs required for platform security, debugging, and preventing denial-of-service attempts.
            </p>
          </div>
        </div>
      </section>

      {/* 3. AI Analysis & Processing */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Cpu className="w-4 h-4 text-amber-400" />
          3. AI Processing & Google Gemini API Disclosure
        </h2>
        <p>
          DealGuard uses the <strong className="text-white">Google Gemini API</strong> (operated by <strong className="text-white">Google LLC</strong>) to power AI-assisted Contract &amp; Terms Analysis and Content Intelligence features. When you submit contract text, extracted PDF text, or content analysis inputs:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-zinc-300">
          <li>
            <strong className="text-white">Server-Side TLS Transmission:</strong> Prompts and extracted contract text are transmitted solely from DealGuard&rsquo;s backend servers to the Google Gemini API over encrypted TLS connections; your API key is never exposed to browsers.
          </li>
          <li>
            <strong className="text-white">Paid API Tier Terms (Production):</strong> When DealGuard operates on a billed Google Cloud / Gemini API Paid Tier, Google does <span className="underline decoration-amber-500/60 font-medium">not</span> use your prompts, contract clauses, or responses to train or improve Google models, and retains inputs/outputs only transiently as required for abuse monitoring, safety enforcement, and legal compliance under Google&rsquo;s Paid Services terms.
          </li>
          <li>
            <strong className="text-white">Unpaid / Free Tier Notice (Non-Billed Environments):</strong> If an evaluation or development deployment uses an unpaid Google Gemini API tier (outside the EEA, UK, and Switzerland), Google&rsquo;s Unpaid Services terms permit Google to retain prompts and outputs and use them&mdash;including human review&mdash;to improve Google products and AI models. Do not submit sensitive, confidential, or regulated personal information when testing in an unpaid environment.
          </li>
          <li>
            <strong className="text-white">DealGuard Storage Control:</strong> DealGuard itself does not sell your contract text or use it to train DealGuard-owned models; your saved deal records remain isolated to your authenticated workspace.
          </li>
        </ul>
      </section>

      {/* 4. How We Use Information */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Key className="w-4 h-4 text-sky-400" />
          4. How We Use Your Information
        </h2>
        <p>
          We use collected information strictly for operational and functional purposes:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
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
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Globe className="w-4 h-4 text-emerald-400" />
          5. Third-Party Infrastructure & Subprocessors
        </h2>
        <p>
          DealGuard relies on established cloud, database, payment, and AI service providers:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
            <p className="font-semibold text-white mb-1">Supabase</p>
            <p className="text-zinc-400">PostgreSQL database hosting, user authentication, and Row Level Security (RLS) enforcement.</p>
          </div>
          <div className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
            <p className="font-semibold text-white mb-1">Razorpay</p>
            <p className="text-zinc-400">Hosted payment checkout, UPI/card mandates, and recurring subscription billing.</p>
          </div>
          <div className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
            <p className="font-semibold text-white mb-1">Google Gemini API (Google LLC)</p>
            <p className="text-zinc-400">Language model processing for contract term checks, deal field extraction, and creator content analysis, subject to Google&rsquo;s Gemini API Data Terms.</p>
          </div>
          <div className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
            <p className="font-semibold text-white mb-1">Vercel</p>
            <p className="text-zinc-400">Application hosting, HTTPS/TLS edge transport encryption, and serverless API execution.</p>
          </div>
        </div>
      </section>

      {/* 6. Security & Data Protection */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-purple-400" />
          6. Security &amp; Row-Level Data Isolation
        </h2>
        <p>
          We implement clear technical safeguards for your creator workspace:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
          <li>
            <strong className="text-white">Strict Row Level Security (RLS):</strong> Every deal, invoice, and deliverable record in PostgreSQL is isolated by authenticated user ID so other users cannot query or view your records.
          </li>
          <li>
            <strong className="text-white">HTTPS Encryption &amp; Provider-Managed Storage Encryption:</strong> Browser-to-server traffic uses HTTPS/TLS transport encryption, and database storage is protected with cloud provider-managed encryption at rest.
          </li>
          <li>
            <strong className="text-white">Ephemeral In-Memory PDF Extraction:</strong> Uploaded PDF contract files are parsed in temporary server memory to extract plain text and are discarded immediately after extraction rather than stored as raw files in DealGuard.
          </li>
        </ul>
      </section>

      {/* 7. Data Retention & Deletion */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Trash2 className="w-4 h-4 text-rose-400" />
          7. Data Retention, Export &amp; Self-Service Deletion
        </h2>
        <p>
          We retain your account and deal information while your account remains open. You have direct self-service control over your data:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
          <li>You can export your deal records (CSV or JSON) and edit or delete individual deals directly inside the workspace at any time.</li>
          <li>You can permanently delete your entire account directly inside <strong className="text-white">Settings → Danger Zone → Delete Account</strong>. Self-service deletion immediately cancels any active recurring Razorpay subscription, removes your deals, profile, and subscription records from our database, and deletes your login identity.</li>
          <li>You may also reach <a href="mailto:privacy@dealguard.app" className="text-amber-400 underline">privacy@dealguard.app</a> for privacy assistance; encrypted infrastructure snapshots age out within 30 days.</li>
        </ul>
      </section>

      {/* 8. User Rights & Contact */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-emerald-400" />
          8. Your Rights & Privacy Inquiries
        </h2>
        <p>
          Depending on your jurisdiction (such as GDPR in Europe or CCPA/CPRA in the United States), you have the right to access, rectify, port, or erase personal data held by DealGuard, as well as the right to lodge a complaint with a supervisory authority.
        </p>
        <p>
          For any privacy inquiries or to exercise your rights, please reach out to our privacy officer at{' '}
          <a href="mailto:privacy@dealguard.app" className="text-amber-400 underline font-mono">
            privacy@dealguard.app
          </a>{' '}
          or visit our <Link to="/legal-contact" className="text-white underline">Legal Contact Directory</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
