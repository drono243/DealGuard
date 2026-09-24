import React from 'react';
import { ShieldCheck, ArrowLeft, Lock, Eye, Database, Globe } from 'lucide-react';
import { useRouter, Link } from '../contexts/RouterContext';

export const PrivacyPage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col justify-between selection:bg-[#2d1b18] selection:text-[#ffedd5]">
      {/* Top Header */}
      <header className="py-5 px-6 border-b border-white/[0.06] bg-[#090a0d]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors"
          >
            <div className="w-6 h-6 rounded flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.2} />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-zinc-100">
              DealGuard
            </span>
          </Link>

          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-white/[0.06] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-12 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800/80 border border-white/[0.08] text-zinc-300 text-xs font-mono mb-4">
              <Lock className="w-3.5 h-3.5 text-zinc-400" />
              <span>Legal & Privacy Compliance</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 font-mono">
              Last updated: September 2026 • DealGuard Inc.
            </p>
          </div>

          <div className="space-y-8 text-sm text-zinc-300 leading-relaxed">
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <Eye className="w-4 h-4 text-emerald-400" />
                1. Overview & Commitment
              </h2>
              <p>
                DealGuard ("we", "our", or "us") provides a business management and brand deal tracking platform tailored for digital creators, influencers, and independent talent. We respect your privacy and are committed to safeguarding the personal, financial, and contractual details you entrust to us.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <Database className="w-4 h-4 text-indigo-400" />
                2. Information We Collect
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-zinc-300">
                <li>
                  <strong className="text-white">Account Information:</strong> When you register, we collect your name, email address, and authentication credentials securely managed via Supabase Authentication.
                </li>
                <li>
                  <strong className="text-white">Deal & Contract Data:</strong> Brand names, deliverables, contract amounts, invoice due dates, content usage rights licensing periods, and internal deal notes entered by you into your workspace.
                </li>
                <li>
                  <strong className="text-white">Payment & Billing Details:</strong> Subscription transactions and recurring mandate authorizations are handled securely by Razorpay. We do not store full credit card numbers or banking secrets on our servers.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                3. How We Use Your Data
              </h2>
              <p>
                We use your data solely to provide, operate, and maintain DealGuard features:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-zinc-300">
                <li>Tracking brand deal deliverables, overdue invoices, and licensing windows.</li>
                <li>Generating automated follow-up reminders and payment alerts.</li>
                <li>Processing 7-day free trials and recurring subscription authorizations via Razorpay.</li>
                <li>Ensuring security, debugging, and preventing unauthorized account access.</li>
              </ul>
              <p className="text-xs text-zinc-400 italic">
                We will never sell, broker, or rent your deal or commercial pricing data to third-party advertisers or brand agencies.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                4. Data Security & Storage
              </h2>
              <p>
                Your deal records and profile information are stored in encrypted databases protected by strict Row Level Security (RLS) policies. Only you have permission to view, edit, or delete your brand deals and invoices.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight">
                5. Your Rights & Data Deletion
              </h2>
              <p>
                You may request complete export or deletion of your account and associated deal history at any time by contacting us at{' '}
                <a href="mailto:support@dealguard.app" className="text-white underline hover:text-amber-300">
                  support@dealguard.app
                </a>
                .
              </p>
            </section>
          </div>

          <div className="pt-6 border-t border-white/[0.08] flex items-center justify-between">
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-lg bg-zinc-800 text-white text-xs font-medium hover:bg-zinc-700 transition-colors"
            >
              ← Return to homepage
            </button>
            <span className="text-xs font-mono text-zinc-500">
              DealGuard Privacy Team
            </span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-white/[0.06] text-center text-xs text-zinc-500 font-mono">
        DealGuard © {new Date().getFullYear()} • Privacy & Data Protection
      </footer>
    </div>
  );
};
