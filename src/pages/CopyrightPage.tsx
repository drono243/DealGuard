import React from 'react';
import { Copyright, ShieldCheck, FileText, CheckCircle2, AlertOctagon, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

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
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          1. 100% Creator Ownership of Your Contracts & Content
        </h2>
        <div className="p-4 rounded-xl bg-zinc-900/70 border border-emerald-500/20 space-y-2 text-xs text-zinc-300">
          <p className="font-semibold text-white text-sm">
            You retain absolute ownership of your intellectual property:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
            <li><strong className="text-white">Uploaded Contracts & PDFs:</strong> DealGuard does NOT claim any copyright, ownership, or intellectual property rights over any contracts, brand agreements, drafts, or PDF documents you upload.</li>
            <li><strong className="text-white">Commercial & Pricing Data:</strong> Your client lists, brand deliverables, sponsorship fee cards, and deal notes remain 100% your private property.</li>
            <li><strong className="text-white">Creative Assets & Media:</strong> Any video links, post drafts, or portfolio samples referenced in DealGuard belong entirely to you or their respective copyright holders.</li>
          </ul>
        </div>
      </section>

      {/* 2. Limited License to DealGuard */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <FileText className="w-4 h-4 text-indigo-400" />
          2. Limited Operating License Granted to DealGuard
        </h2>
        <p>
          By uploading contracts or entering deal details into DealGuard, you grant DealGuard a limited, revocable, non-exclusive, royalty-free license solely to:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-zinc-300">
          <li>Temporarily buffer and extract text characters from uploaded PDF files.</li>
          <li>Transmit the extracted contract text to secure AI inference pipelines to generate clause summaries.</li>
          <li>Store and display the parsed deal terms and deliverables in your authenticated account view.</li>
        </ul>
        <p className="text-xs text-zinc-400 italic">
          This limited license exists solely to provide the DealGuard service to you. DealGuard does not publish, distribute, or publicly exhibit your uploaded contracts.
        </p>
      </section>

      {/* 3. DealGuard Platform IP */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          3. DealGuard Proprietary Intellectual Property
        </h2>
        <p>
          The DealGuard platform and all associated components are the exclusive proprietary property of DealGuard Inc. and its licensors:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-zinc-300 text-xs">
          <li><strong>Software & Code:</strong> All source code, frontend logic, database architectures, APIs, algorithms, and backend services.</li>
          <li><strong>Brand Identity:</strong> The DealGuard name, trademarks, logos, domain names, shield icons, and brand assets.</li>
          <li><strong>Visual Design:</strong> User interface styling, dashboard layouts, icons, typography arrangements, and aesthetic presentations.</li>
          <li><strong>Proprietary Prompts:</strong> Custom prompt architectures, heuristics, and evaluation frameworks utilized by our Contract & Terms Checker.</li>
        </ul>
        <p className="text-xs text-zinc-400">
          You may not copy, reverse engineer, decompile, scrape, reproduce, or create derivative works from the DealGuard platform without express prior written consent.
        </p>
      </section>

      {/* 4. DMCA & Copyright Takedown Procedure */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <AlertOctagon className="w-4 h-4 text-rose-400" />
          4. DMCA & Copyright Takedown Procedure
        </h2>
        <p>
          DealGuard complies with the Digital Millennium Copyright Act (17 U.S.C. § 512) and international copyright standards. If you believe that material hosted or processed on DealGuard infringes your copyright, you may submit a formal notification to our designated copyright agent containing:
        </p>
        <ol className="list-decimal pl-5 space-y-1.5 text-zinc-300 text-xs">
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
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-emerald-400" />
          5. Designated Copyright Agent Contact
        </h2>
        <p>
          Submit notices of claimed copyright infringement directly to:
        </p>
        <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/[0.08] space-y-1 text-xs font-mono">
          <p className="text-white font-semibold">DealGuard Inc. - Legal & IP Compliance</p>
          <p className="text-amber-400">Attention: Copyright Agent</p>
          <p className="text-zinc-300">Email: <a href="mailto:copyright@dealguard.app" className="underline">copyright@dealguard.app</a></p>
          <p className="text-zinc-400">Secondary: <a href="mailto:legal@dealguard.app" className="underline">legal@dealguard.app</a></p>
        </div>
      </section>
    </LegalLayout>
  );
};
