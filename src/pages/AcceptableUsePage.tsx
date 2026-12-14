import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Cpu, Ban, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';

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
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" />
          1. Permitted &amp; Intended Use
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard is designed exclusively for content creators, influencers, creative talent, agents, and managers to organize authentic commercial brand collaborations. Permitted activities include:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>Tracking legitimate sponsorship opportunities, deliverables, and payment milestones.</li>
          <li>Monitoring content licensing terms and commercial usage rights expiration dates.</li>
          <li>Sending professional follow-up reminders to brands regarding pending invoices and deliverables.</li>
          <li>Uploading authentic brand contracts and sponsorship agreements (up to 20 MB) for informational analysis.</li>
        </ul>
      </section>

      {/* 2. Prohibited Activities */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <XCircle className="w-4 h-4 text-[var(--danger-text)]" />
          2. Prohibited Conduct &amp; Activities
        </h2>
        <p className="text-[var(--text-secondary)]">
          You agree not to use DealGuard for any of the following unauthorized or harmful actions:
        </p>

        <div className="space-y-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
              <Ban className="w-4 h-4" />
              A. Malicious File Uploads &amp; PDF Exploits
            </h3>
            <p className="text-[var(--text-secondary)]">
              Uploading corrupted PDF files, documents carrying malware, embedded malicious scripts, macro exploits, or attempts to cause denial-of-service in serverless PDF parsing workers.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
              <Ban className="w-4 h-4" />
              B. Security Circumvention &amp; Penetration
            </h3>
            <p className="text-[var(--text-secondary)]">
              Attempting to bypass authentication barriers, probe or scan system vulnerabilities, interfere with Supabase Row Level Security (RLS) rules, or spoof another user’s authorization tokens.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
              <Ban className="w-4 h-4" />
              C. Automated Scraping &amp; API Abuse
            </h3>
            <p className="text-[var(--text-secondary)]">
              Using bots, scrapers, crawlers, or automated scripts to siphon application data, extract proprietary AI system prompts, or flood our payment verification or webhook endpoints.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
              <Ban className="w-4 h-4" />
              D. Fraudulent Brand Operations &amp; Spam
            </h3>
            <p className="text-[var(--text-secondary)]">
              Using DealGuard reminder templates to send abusive, deceptive, fraudulent, or harassing messages to brands, sponsors, or third parties.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--danger-text)] flex items-center gap-2">
              <Ban className="w-4 h-4" />
              E. Reselling &amp; Unauthorized Workspace Sharing
            </h3>
            <p className="text-[var(--text-secondary)]">
              Reselling, leasing, sublicensing, or distributing access to DealGuard Pro subscriptions without formal enterprise authorization.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Fair Use & AI Compute Limits */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[var(--accent)]" />
          3. Fair Use &amp; Compute Safeguards
        </h2>
        <p className="text-[var(--text-secondary)]">
          To maintain stability, responsive latency, and high availability for all creators:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)] text-[13px]">
          <li><strong className="text-[var(--text-primary)] font-semibold">PDF File Size Limit:</strong> Contract files are capped at <strong className="text-[var(--text-primary)] font-semibold">20 MB</strong> per upload. Files exceeding this limit are blocked at the client and server levels.</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Fair AI Extraction Frequency:</strong> Contract analysis requests are subject to automated rate limiting to protect shared compute resources. Automated programmatic loops that generate excessive AI requests will be throttled.</li>
        </ul>
      </section>

      {/* 4. Enforcement & Termination */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--warning-text)]" />
          4. Investigation &amp; Account Suspension
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard reserves the right to investigate suspected violations of this Acceptable Use Policy. If we determine that an account has engaged in malicious uploads, unauthorized security probing, or fraud, DealGuard may immediately suspend or permanently terminate access without prior notice or refund, and may report illegal activities to law enforcement authorities.
        </p>
      </section>

      {/* 5. Reporting Abuse */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-[var(--accent)]" />
          5. Reporting Violations &amp; Abuse
        </h2>
        <p className="text-[var(--text-secondary)]">
          If you discover a security vulnerability or suspect another user is misusing DealGuard, please notify our trust and safety team immediately:
        </p>
        <p className="text-[14px] font-semibold text-[var(--accent)] bg-[var(--bg-surface-raised)] px-3.5 py-2.5 rounded-lg border border-[var(--border)] inline-block">
          abuse@dealguard.app
        </p>
        <p className="text-[12px] text-[var(--text-muted)]">
          Responsible security disclosure reports are prioritized by our engineering team.
        </p>
      </section>
    </LegalLayout>
  );
};
