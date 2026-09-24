import React from 'react';
import { ShieldCheck, ArrowLeft, FileText, CreditCard, RefreshCw, AlertTriangle } from 'lucide-react';
import { useRouter, Link } from '../contexts/RouterContext';

export const TermsPage: React.FC = () => {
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
              <FileText className="w-3.5 h-3.5 text-zinc-400" />
              <span>Terms of Service</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-zinc-400 font-mono">
              Effective Date: September 2026 • DealGuard Inc.
            </p>
          </div>

          <div className="space-y-8 text-sm text-zinc-300 leading-relaxed">
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight">
                1. Acceptance of Terms
              </h2>
              <p>
                By registering, accessing, or subscribing to DealGuard Pro, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our services.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                2. Subscription Plans, 7-Day Free Trial & ₹5 Authorization
              </h2>
              <p>
                DealGuard offers creator subscription plans on a monthly (₹399/month) or yearly (₹3,599/year) recurring basis.
              </p>
              <div className="p-4 rounded-xl bg-zinc-900/80 border border-white/[0.08] space-y-2 text-xs text-zinc-300">
                <p>
                  <strong className="text-white">7-Day Free Trial:</strong> Eligible new users receive a 7-day complimentary trial with full platform features upon authorizing recurring mandate payment details through Razorpay.
                </p>
                <p>
                  <strong className="text-white">₹5 Refundable Authorization:</strong> Razorpay and your card/UPI issuing bank place a temporary ₹5 authorization hold to authenticate payment details for the mandate. This ₹5 is automatically released or refunded to your account within 24 to 48 hours according to banking rules.
                </p>
                <p>
                  <strong className="text-white">Recurring Billing:</strong> Your first subscription fee (₹399/mo or ₹3,599/yr) is billed upon expiration of the 7-day free trial unless cancelled prior to the trial end timestamp.
                </p>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-400" />
                3. Cancellation & Refund Policy
              </h2>
              <p>
                You may cancel your recurring subscription at any time directly through your Account Settings or by contacting support.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-zinc-300">
                <li>If you cancel during the 7-day free trial, you will not be charged any recurring fee.</li>
                <li>If you cancel after a billing cycle begins, your premium access will remain active until the end of the paid billing period.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                4. User Obligations & Accuracy
              </h2>
              <p>
                You are responsible for the accuracy of deal dates, amounts, and usage terms you input into DealGuard. DealGuard calculates alerts and milestones based on user-provided records and does not provide legal representation or debt collection agency services.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white tracking-tight">
                5. Contact & Inquiries
              </h2>
              <p>
                For questions regarding subscriptions, mandates, or these Terms, please reach out to us at{' '}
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
              DealGuard Terms
            </span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-white/[0.06] text-center text-xs text-zinc-500 font-mono">
        DealGuard © {new Date().getFullYear()} • Terms of Service
      </footer>
    </div>
  );
};
