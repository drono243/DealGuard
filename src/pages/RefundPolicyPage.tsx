import React from 'react';
import { RotateCcw, CheckCircle2, Clock, HelpCircle, ShieldAlert, CreditCard, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const RefundPolicyPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/refund-policy"
      badgeText="Billing & Subscription Rules"
      title="Refund & Cancellation Policy"
      lastUpdated="September 25, 2026"
      summaryText="Clear, transparent terms regarding our 7-day free trial, ₹5 refundable verification hold, recurring subscription renewals, cancellation procedures, and refund eligibility."
    >
      {/* 1. Subscription Overview */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-emerald-400" />
          1. Subscription Billing Overview
        </h2>
        <p>
          DealGuard Pro is offered as a recurring software-as-a-service (SaaS) subscription designed to give creators uninterrupted access to deal tracking, pipeline organization, payment follow-up automation, and contract analysis.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.08] space-y-1">
            <span className="text-amber-400 font-mono text-[11px] uppercase tracking-wider font-semibold">Monthly Plan</span>
            <p className="text-white font-semibold text-base">₹399 / month</p>
            <p className="text-zinc-400">Billed monthly after trial. Cancel anytime before renewal date.</p>
          </div>
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.08] space-y-1">
            <span className="text-emerald-400 font-mono text-[11px] uppercase tracking-wider font-semibold">Annual Plan</span>
            <p className="text-white font-semibold text-base">₹3,599 / year</p>
            <p className="text-zinc-400">Save 25%. Billed yearly after trial. Cancel anytime before renewal date.</p>
          </div>
        </div>
      </section>

      {/* 2. 7-Day Free Trial & ₹5 Authorization */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-400" />
          2. The 7-Day Free Trial & ₹5 Refundable Hold
        </h2>
        <p>
          We want every creator to test DealGuard thoroughly with their actual brand workflow before paying a subscription fee:
        </p>
        <div className="p-4 rounded-xl bg-zinc-900/70 border border-white/[0.08] space-y-3 text-xs text-zinc-300">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">Full Feature Access:</strong> You get unrestricted access to all Pro features—deal management, invoice tracking, usage rights monitoring, and AI contract analysis—during the entire 7-day period.
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">₹5 Refundable Authorization Check:</strong> When setting up your recurring mandate via Razorpay, your bank or UPI provider will authorize a temporary ₹5 verification transaction. <span className="underline decoration-emerald-500/50">This is not a fee</span>. The ₹5 is automatically released or refunded back to your account within 24 to 48 hours according to standard banking clearing cycles.
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">Zero Charge If Cancelled:</strong> If you cancel your subscription at any moment during the 7 days prior to trial expiration, your card or UPI will not be charged the recurring subscription fee.
            </div>
          </div>
        </div>
      </section>

      {/* 3. Cancellation Procedure */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-amber-400" />
          3. How to Cancel Your Subscription
        </h2>
        <p>
          We believe in hassle-free cancellation with no phone calls, hidden hurdles, or forced surveys:
        </p>
        <ol className="list-decimal pl-5 space-y-2 text-zinc-300">
          <li>
            <strong className="text-white">Self-Service in Settings:</strong> Log in to DealGuard, click on <span className="font-mono text-xs bg-zinc-800 px-1.5 py-0.5 rounded text-white">Settings</span> in the left sidebar, navigate to the <span className="font-mono text-xs bg-zinc-800 px-1.5 py-0.5 rounded text-white">Subscription & Billing</span> tab, and click <strong className="text-white">Cancel Subscription</strong>.
          </li>
          <li>
            <strong className="text-white">Direct Email Request:</strong> Alternatively, email <a href="mailto:billing@dealguard.app" className="text-amber-400 underline">billing@dealguard.app</a> from the email address registered with your DealGuard account requesting cancellation. Our billing team will process your cancellation within 24 business hours.
          </li>
        </ol>
        <p className="text-xs text-zinc-400">
          Upon cancellation, your subscription will be marked as canceled. You will continue to have access to your workspace and deal records until the current paid billing period ends. At that point, no further recurring charges will be initiated.
        </p>
      </section>

      {/* 4. Refund Eligibility */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-sky-400" />
          4. Refund Eligibility & Rules
        </h2>
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">A. Free Trial Periods</h3>
            <p className="text-zinc-300">
              Cancellations made within the 7-day trial period prevent any subscription charge. If an unexpected charge occurs due to a technical glitch, a full 100% refund is issued immediately upon contacting our billing team.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">B. Duplicate or Unauthorized Charges</h3>
            <p className="text-zinc-300">
              If an errant network event or gateway error causes duplicate transactions, or if you identify a fraudulent charge, notify us immediately. Verified duplicate transactions are refunded in full within 3-5 business days.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">C. Annual Subscription Grace Period</h3>
            <p className="text-zinc-300">
              If you are charged for an annual renewal and forgot to cancel beforehand, we offer a <strong className="text-white">48-hour grace window</strong>. If you contact us within 48 hours of an annual renewal charge without substantial platform usage during that renewal period, we will cancel the subscription and issue a full refund.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-1">
            <h3 className="text-sm font-semibold text-white">D. Monthly Subscription Renewals</h3>
            <p className="text-zinc-300">
              Because monthly plans are billed in short increments of ₹399 and grant instant on-demand access to compute-intensive features (including AI contract analyses), completed monthly fees are generally non-refundable once the billing cycle begins.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Payment Disputes & Chargebacks */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-purple-400" />
          5. Chargebacks & Direct Dispute Resolution
        </h2>
        <p>
          We encourage creators to contact us at <a href="mailto:billing@dealguard.app" className="text-amber-400 underline">billing@dealguard.app</a> before initiating an inquiry with your bank or credit card company. Bank dispute processes can take anywhere from 30 to 90 days to settle, whereas our internal billing team can directly resolve and process legitimate refund requests within 24 to 48 hours.
        </p>
      </section>

      {/* 6. Contact Billing */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-emerald-400" />
          6. Billing Support Contact
        </h2>
        <p>
          For any questions regarding past invoices, upcoming charges, tax receipts, or refund requests, please email:
        </p>
        <p className="font-mono text-sm text-amber-300 bg-zinc-900/80 p-3 rounded-lg border border-white/[0.08] inline-block">
          billing@dealguard.app
        </p>
        <p className="text-xs text-zinc-400">
          Please include the email address associated with your DealGuard account and any relevant Razorpay payment IDs for expedited service.
        </p>
      </section>
    </LegalLayout>
  );
};
