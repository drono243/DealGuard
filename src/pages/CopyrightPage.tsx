import React from 'react';
import { ShieldCheck, FileText, CheckCircle2, AlertOctagon, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';

export const CopyrightPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/copyright"
      badgeText="Intellectual Property & Copyright"
      title="Intellectual Property & Copyright Policy"
      lastUpdated="September 25, 2026"
      summaryText="Clear rules establishing creator ownership of all uploaded contracts and media, DealGuard's proprietary platform rights, and DMCA takedown procedures."
    >
      {/* 1. Creator Content Ownership */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" />
          1. 100% Creator Ownership of Your Contracts &amp; Content
        </h2>
        <div className="p-5 rounded-xl bg-[var(--success-bg)]/50 border border-[var(--success-border)] space-y-2.5 text-[13px] text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)] text-[14px]">
            You retain absolute ownership of your intellectual property:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong className="text-[var(--text-primary)] font-semibold">Uploaded Contracts &amp; PDFs:</strong> DealGuard does NOT claim any copyright, ownership, or intellectual property rights over any contracts, brand agreements, drafts, or PDF documents you upload.</li>
            <li><strong className="text-[var(--text-primary)] font-semibold">Commercial &amp; Pricing Data:</strong> Your client lists, brand deliverables, sponsorship fee cards, and deal notes remain 100% your private property.</li>
            <li><strong className="text-[var(--text-primary)] font-semibold">Creative Assets &amp; Media:</strong> Any video links, post drafts, or portfolio samples referenced in DealGuard belong entirely to you or their respective copyright holders.</li>
          </ul>
        </div>
      </section>

      {/* 2. Limited License to DealGuard */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--accent)]" />
          2. Limited Operating License Granted to DealGuard
        </h2>
        <p className="text-[var(--text-secondary)]">
          By uploading contracts or entering deal details into DealGuard, you grant DealGuard a limited, revocable, non-exclusive, royalty-free license solely to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)]">
          <li>Temporarily buffer and extract text characters from uploaded PDF files.</li>
          <li>Transmit the extracted contract text to secure AI inference pipelines to generate clause summaries.</li>
          <li>Store and display the parsed deal terms and deliverables in your authenticated account view.</li>
        </ul>
        <p className="text-[13px] text-[var(--text-muted)] italic">
          This limited license exists solely to provide the DealGuard service to you. DealGuard does not publish, distribute, or publicly exhibit your uploaded contracts.
        </p>
      </section>

      {/* 3. DealGuard Platform IP */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
          3. DealGuard Proprietary Intellectual Property
        </h2>
        <p className="text-[var(--text-secondary)]">
          The DealGuard platform and all associated components are the exclusive proprietary property of DealGuard Inc. and its licensors:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-secondary)] text-[13px]">
          <li><strong className="text-[var(--text-primary)] font-semibold">Software &amp; Code:</strong> All source code, frontend logic, database architectures, APIs, algorithms, and backend services.</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Brand Identity:</strong> The DealGuard name, trademarks, logos, domain names, shield icons, and brand assets.</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Visual Design:</strong> User interface styling, dashboard layouts, icons, typography arrangements, and aesthetic presentations.</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Proprietary Prompts:</strong> Custom prompt architectures, heuristics, and evaluation frameworks utilized by our Contract &amp; Terms Checker.</li>
        </ul>
        <p className="text-[13px] text-[var(--text-muted)]">
          You may not copy, reverse engineer, decompile, scrape, reproduce, or create derivative works from the DealGuard platform without express prior written consent.
        </p>
      </section>

      {/* 4. DMCA & Copyright Takedown Procedure */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <AlertOctagon className="w-4 h-4 text-[var(--danger-text)]" />
          4. DMCA &amp; Copyright Takedown Procedure
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard complies with the Digital Millennium Copyright Act (17 U.S.C. § 512) and international copyright standards. If you believe that material hosted or processed on DealGuard infringes your copyright, you may submit a formal notification to our designated copyright agent containing:
        </p>
        <ol className="list-decimal pl-5 space-y-1.5 text-[var(--text-secondary)] text-[13px]">
          <li>A physical or electronic signature of a person authorized to act on behalf of the copyright owner.</li>
          <li>Identification of the copyrighted work claimed to have been infringed.</li>
          <li>Identification of the material claimed to be infringing, with sufficient information for DealGuard to locate it.</li>
          <li>Your contact information (name, address, telephone number, and email address).</li>
          <li>A statement that you have a good-faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.</li>
          <li>A statement made under penalty of perjury that the information in the notification is accurate and that you are authorized to act on behalf of the owner.</li>
        </ol>
      </section>

      {/* 5. Copyright Agent Contact */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-[var(--accent)]" />
          5. Designated Copyright Agent Contact
        </h2>
        <p className="text-[var(--text-secondary)]">
          Submit notices of claimed copyright infringement directly to:
        </p>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1 text-[13px]">
          <p className="text-[var(--text-primary)] font-semibold">DealGuard Inc. - Legal &amp; IP Compliance</p>
          <p className="text-[var(--accent)] font-medium">Attention: Copyright Agent</p>
          <p className="text-[var(--text-secondary)]">Email: <a href="mailto:copyright@dealguard.app" className="underline text-[var(--text-primary)]">copyright@dealguard.app</a></p>
          <p className="text-[var(--text-muted)]">Secondary: <a href="mailto:legal@dealguard.app" className="underline">legal@dealguard.app</a></p>
        </div>
      </section>
    </LegalLayout>
  );
};
