import React from 'react';
import { RotateCcw, CheckCircle2, Clock, HelpCircle, ShieldAlert, CreditCard, Mail } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';

export const RefundPolicyPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/refund-policy"
      badgeText="Billing & Subscription Rules"
      title="Refund & Cancellation Policy"
      lastUpdated="September 25, 2026"
      summaryText="Clear, transparent terms covering our cardless 7-day free trial (zero auto-charge), voluntary paid Razorpay mandates (₹399/mo or ₹3,599/yr), temporary ₹5 verification holds, cancellation timing, and data exports."
    >
      {/* 1. Subscription Overview */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[var(--accent)]" />
          1. Subscription Billing Overview
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard Pro offers a <strong className="text-[var(--text-primary)] font-semibold">cardless 7-day free trial</strong> first (₹0 charged, zero auto-renewal), followed by your voluntary choice of Monthly or Annual recurring billing via Razorpay when you choose to upgrade:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1.5">
            <span className="dg-badge dg-badge-neutral">Monthly plan</span>
            <p className="text-[var(--text-primary)] font-semibold text-[18px] tabular-nums">₹399 / month</p>
            <p className="text-[var(--text-secondary)]">Selected voluntarily when upgrading. Cancel anytime before next renewal.</p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1.5">
            <span className="dg-badge dg-badge-success">Annual plan</span>
            <p className="text-[var(--text-primary)] font-semibold text-[18px] tabular-nums">₹3,599 / year</p>
            <p className="text-[var(--text-secondary)]">Save 25% compared to monthly billing. Cancel anytime before next renewal.</p>
          </div>
        </div>
      </section>

      {/* 2. Cardless Trial vs Paid Mandate ₹5 Verification */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--accent)]" />
          2. Cardless 7-Day Free Trial &amp; Paid ₹5 Mandate Hold
        </h2>
        <p className="text-[var(--text-secondary)]">
          We separate trying DealGuard from setting up recurring billing so there are no unexpected renewals:
        </p>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-3 text-[13px] text-[var(--text-secondary)]">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--text-primary)] font-semibold">Cardless 7-Day Trial (Zero Auto-Charge):</strong> Starting the 7-day trial requires no credit card or UPI mandate. Your trial grants full access for 7 days and expires automatically with ₹0 billed unless you voluntarily select Monthly or Annual Pro later.
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--text-primary)] font-semibold">₹5 Refundable Authorization Check (Paid Upgrade Only):</strong> When you voluntarily start a paid Monthly or Annual subscription via Razorpay, your bank or UPI provider may place a temporary ₹5 verification hold to authenticate the recurring mandate. <span className="underline font-medium text-[var(--text-primary)]">This is not an extra fee</span> and is automatically reversed or refunded by your bank/Razorpay within 24–48 hours.
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--text-primary)] font-semibold">Clear Disclosure Before Checkout:</strong> DealGuard displays this ₹5 mandate disclosure directly above the Razorpay checkout button before you confirm any paid plan.
            </div>
          </div>
        </div>
      </section>

      {/* 3. Cancellation Procedure */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-[var(--accent)]" />
          3. How Cancellation Works &amp; Post-Cancellation Access
        </h2>
        <p className="text-[var(--text-secondary)]">
          You can stop renewal with zero friction:
        </p>
        <ol className="list-decimal pl-5 space-y-2 text-[var(--text-secondary)]">
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Instant Self-Service in Settings (Recommended):</strong> Log in to DealGuard, open <span className="dg-badge dg-badge-neutral">Settings</span>, and click <strong className="text-[var(--text-primary)] font-semibold">Cancel Subscription</strong>. Cancellation takes effect immediately and disables future Razorpay renewals right away.
          </li>
          <li>
            <strong className="text-[var(--text-primary)] font-semibold">Direct Email Request (Allow 24 Business Hours):</strong> Alternatively, email <a href="mailto:billing@dealguard.app" className="text-[var(--accent)] underline">billing@dealguard.app</a> from your registered DealGuard email. Because manual email requests take up to <strong>24 business hours</strong> to process, please email at least 24–48 hours prior to your renewal timestamp, or use instant self-service inside Settings.
          </li>
        </ol>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-[var(--text-primary)] font-semibold">Post-Cancellation Access &amp; Export:</strong> After cancelling, you keep full Pro access until the current paid period or trial ends. Once ended, no further charges occur, your existing deal records remain preserved (unless you delete your account), and you can still download your deals anytime as CSV or JSON from Settings or the renewal page.
        </p>
      </section>

      {/* 4. Refund Eligibility */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[var(--accent)]" />
          4. Refund Eligibility &amp; Rules
        </h2>
        <div className="space-y-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">A. Cardless 7-Day Free Trial</h3>
            <p className="text-[var(--text-secondary)]">
              Because our 7-day trial requires no card or mandate, no fee is ever billed automatically at trial expiration. If an unexpected duplicate or technical charge ever happens after upgrading, a 100% refund is issued upon contacting our billing team.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">B. Duplicate or Unauthorized Charges</h3>
            <p className="text-[var(--text-secondary)]">
              If an errant network event or gateway error causes duplicate transactions, or if you identify a fraudulent charge, notify us immediately. Verified duplicate transactions are refunded in full within 3-5 business days.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">C. Annual Subscription Grace Period</h3>
            <p className="text-[var(--text-secondary)]">
              If you are charged for an annual renewal and forgot to cancel beforehand, we offer a <strong className="text-[var(--text-primary)] font-semibold">48-hour grace window</strong>. If you contact us within 48 hours of an annual renewal charge without substantial platform usage during that renewal period, we will cancel the subscription and issue a full refund.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-1">
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">D. Monthly Subscription Renewals</h3>
            <p className="text-[var(--text-secondary)]">
              Because monthly plans are billed in short increments of ₹399 and grant instant on-demand access to compute-intensive features (including AI contract analyses), completed monthly fees are generally non-refundable once the billing cycle begins.
            </p>
          </div>
        </div>
      </section>

      {/* 5. Payment Disputes & Chargebacks */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--accent)]" />
          5. Chargebacks &amp; Direct Dispute Resolution
        </h2>
        <p className="text-[var(--text-secondary)]">
          We encourage creators to contact us at <a href="mailto:billing@dealguard.app" className="text-[var(--accent)] underline">billing@dealguard.app</a> before initiating an inquiry with your bank or credit card company. Bank dispute processes can take anywhere from 30 to 90 days to settle, whereas our internal billing team can directly resolve and process legitimate refund requests within 24 to 48 hours.
        </p>
      </section>

      {/* 6. Contact Billing */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Mail className="w-4 h-4 text-[var(--accent)]" />
          6. Billing Support Contact
        </h2>
        <p className="text-[var(--text-secondary)]">
          For any questions regarding past invoices, upcoming charges, tax receipts, or refund requests, please email:
        </p>
        <p className="text-[14px] font-semibold text-[var(--accent)] bg-[var(--bg-surface-raised)] px-3.5 py-2.5 rounded-lg border border-[var(--border)] inline-block">
          billing@dealguard.app
        </p>
        <p className="text-[12px] text-[var(--text-muted)]">
          Please include the email address associated with your DealGuard account and any relevant Razorpay payment IDs for expedited service.
        </p>
      </section>
    </LegalLayout>
  );
};
