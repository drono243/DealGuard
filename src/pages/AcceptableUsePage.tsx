import React from 'react';
import { ShieldAlert, CheckCircle2, XCircle, AlertTriangle, Cpu, Ban, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const AcceptableUsePage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/acceptable-use"
      badgeText="Platform Security & Standards"
      title="Acceptable Use Policy"
      lastUpdated="September 25, 2026"
      summaryText="This Acceptable Use Policy outlines the rules and standards governing creator interactions with DealGuard, preventing abuse, malicious uploads, and security violations."
    >
      {/* 1. Permitted Use */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          1. Permitted & Intended Use
        </h2>
        <p>
          DealGuard is designed exclusively for content creators, influencers, creative talent, agents, and managers to organize authentic commercial brand collaborations. Permitted activities include:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-zinc-300">
          <li>Tracking legitimate sponsorship opportunities, deliverables, and payment milestones.</li>
          <li>Monitoring content licensing terms and commercial usage rights expiration dates.</li>
          <li>Sending professional follow-up reminders to brands regarding pending invoices and deliverables.</li>
          <li>Uploading authentic brand contracts and sponsorship agreements (up to 20 MB) for informational analysis.</li>
        </ul>
      </section>

      {/* 2. Prohibited Activities */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <XCircle className="w-4 h-4 text-rose-400" />
          2. Prohibited Conduct & Activities
        </h2>
        <p>
          You agree not to use DealGuard for any of the following unauthorized or harmful actions:
        </p>

        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] space-y-1">
            <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
              <Ban className="w-3.5 h-3.5" />
              A. Malicious File Uploads & PDF Exploits
            </h3>
            <p className="text-zinc-300">
              Uploading corrupted PDF files, documents carrying malware, embedded malicious scripts, macro exploits, or attempts to cause denial-of-service in serverless PDF parsing workers.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] space-y-1">
            <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
              <Ban className="w-3.5 h-3.5" />
              B. Security Circumvention & Penetration
            </h3>
            <p className="text-zinc-300">
              Attempting to bypass authentication barriers, probe or scan system vulnerabilities, interfere with Supabase Row Level Security (RLS) rules, or spoof another user’s authorization tokens.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] space-y-1">
            <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
              <Ban className="w-3.5 h-3.5" />
              C. Automated Scraping & API Abuse
            </h3>
            <p className="text-zinc-300">
              Using bots, scrapers, crawlers, or automated scripts to siphon application data, extract proprietary AI system prompts, or flood our payment verification or webhook endpoints.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] space-y-1">
            <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
              <Ban className="w-3.5 h-3.5" />
              D. Fraudulent Brand Operations & Spam
            </h3>
            <p className="text-zinc-300">
              Using DealGuard reminder templates to send abusive, deceptive, fraudulent, or harassing messages to brands, sponsors, or third parties.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-white/[0.08] space-y-1">
            <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
              <Ban className="w-3.5 h-3.5" />
              E. Reselling & Unauthorized Workspace Sharing
            </h3>
            <p className="text-zinc-300">
              Reselling, leasing, sublicensing, or distributing access to DealGuard Pro subscriptions without formal enterprise authorization.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Fair Use & AI Compute Limits */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          3. Fair Use & Compute Safeguards
        </h2>
        <p>
          To maintain stability, responsive latency, and high availability for all creators:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-zinc-300 text-xs">
          <li><strong>PDF File Size Limit:</strong> Contract files are capped at <strong className="text-white">20 MB</strong> per upload. Files exceeding this limit are blocked at the client and server levels.</li>
          <li><strong>Fair AI Extraction Frequency:</strong> Contract analysis requests are subject to automated rate limiting to protect shared compute resources. Automated programmatic loops that generate excessive AI requests will be throttled.</li>
        </ul>
      </section>

      {/* 4. Enforcement & Termination */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          4. Investigation & Account Suspension
        </h2>
        <p>
          DealGuard reserves the right to investigate suspected violations of this Acceptable Use Policy. If we determine that an account has engaged in malicious uploads, unauthorized security probing, or fraud, DealGuard may immediately suspend or permanently terminate access without prior notice or refund, and may report illegal activities to law enforcement authorities.
        </p>
      </section>

      {/* 5. Reporting Abuse */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-emerald-400" />
          5. Reporting Violations & Abuse
        </h2>
        <p>
          If you discover a security vulnerability or suspect another user is misusing DealGuard, please notify our trust and safety team immediately:
        </p>
        <p className="font-mono text-sm text-amber-300 bg-zinc-900/80 p-3 rounded-lg border border-white/[0.08] inline-block">
          abuse@dealguard.app
        </p>
        <p className="text-xs text-zinc-400">
          Responsible security disclosure reports are prioritized by our engineering team.
        </p>
      </section>
    </LegalLayout>
  );
};
