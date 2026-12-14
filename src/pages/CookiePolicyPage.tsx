import React from 'react';
import { Cookie, ShieldCheck, Sliders, Lock, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import { LegalLayout } from '../components/LegalLayout';
import { Link } from '../contexts/RouterContext';

export const CookiePolicyPage: React.FC = () => {
  return (
    <LegalLayout
      currentPath="/cookie-policy"
      badgeText="Browser Storage & Tracking"
      title="Cookie Policy"
      lastUpdated="September 25, 2026"
      summaryText="This Cookie Policy explains how DealGuard uses browser cookies, local storage, and session tokens to keep your creator account authenticated and your preferences saved."
    >
      {/* 1. What Are Cookies */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Cookie className="w-4 h-4 text-[var(--accent)]" />
          1. What Are Cookies and Local Storage?
        </h2>
        <p className="text-[var(--text-secondary)]">
          Cookies are small text files placed on your computer or mobile device by websites that you visit. Modern web applications also use related browser storage mechanisms, such as <strong className="text-[var(--text-primary)] font-semibold">localStorage</strong> and <strong className="text-[var(--text-primary)] font-semibold">sessionStorage</strong>, to retain state, preferences, and authentication tokens securely between page reloads.
        </p>
      </section>

      {/* 2. How DealGuard Uses Cookies */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
          2. How We Use Cookies &amp; Storage
        </h2>
        <p className="text-[var(--text-secondary)]">
          DealGuard uses minimal storage strictly required to deliver a reliable, secure user experience:
        </p>

        <div className="space-y-3 text-[13px]">
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-[14px]">
              <Lock className="w-4 h-4 text-[var(--success-text)]" />
              <span>A. Strictly Necessary &amp; Authentication Storage (Essential)</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              These are required for DealGuard to function. Without them, you cannot log into your account, access your deals, or manage your subscription:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
              <li><strong className="text-[var(--text-primary)] font-semibold">Supabase Auth Session:</strong> Secure JWT access tokens and refresh tokens stored in localStorage to keep your session authenticated across navigation.</li>
              <li><strong className="text-[var(--text-primary)] font-semibold">CSRF &amp; Security Tokens:</strong> Cryptographic tokens to verify that API requests originate from your authentic browser session.</li>
              <li><strong className="text-[var(--text-primary)] font-semibold">Razorpay Gateway Session:</strong> Ephemeral tokens loaded during active checkout modals to handle card/UPI authentication.</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2">
            <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-[14px]">
              <Sliders className="w-4 h-4 text-[var(--accent)]" />
              <span>B. Functional &amp; Preference Storage</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              These store your personalized application choices so you don’t have to reconfigure them each time:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
              <li><strong className="text-[var(--text-primary)] font-semibold">Interface State:</strong> Retaining sidebar collapsed/expanded state, dark mode preferences, and active filter tabs in deal lists.</li>
              <li><strong className="text-[var(--text-primary)] font-semibold">Terms Checker Drafts:</strong> Temporary local storage of in-progress contract text to prevent accidental data loss if you refresh your browser.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. What We Do Not Do */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
          3. What We Do NOT Track
        </h2>
        <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2 text-[13px] text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">We respect creator privacy:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>We do <strong className="text-[var(--text-primary)] font-semibold">NOT</strong> use third-party behavioral advertising cookies or cross-site tracking pixels (such as Meta Pixel or TikTok marketing tags).</li>
            <li>We do <strong className="text-[var(--text-primary)] font-semibold">NOT</strong> share or sell your browsing history, deal metrics, or uploaded contracts with advertising exchanges or data brokers.</li>
          </ul>
        </div>
      </section>

      {/* 4. Managing Cookies */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
          <Info className="w-4 h-4 text-[var(--accent)]" />
          4. How to Control and Delete Cookies
        </h2>
        <p className="text-[var(--text-secondary)]">
          You have the right to accept or refuse cookies. Most web browsers automatically accept cookies, but you can modify your browser settings to decline cookies or delete stored data at any time:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)] text-[13px]">
          <li><strong className="text-[var(--text-primary)] font-semibold">Google Chrome:</strong> Settings → Privacy and security → Cookies and other site data</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Apple Safari:</strong> Preferences → Privacy → Manage Website Data</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Mozilla Firefox:</strong> Settings → Privacy &amp; Security → Cookies and Site Data</li>
          <li><strong className="text-[var(--text-primary)] font-semibold">Microsoft Edge:</strong> Settings → Cookies and site permissions</li>
        </ul>
        <div className="p-4 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[13px] text-[var(--warning-text)] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Notice on Disabling Essential Storage:</strong> If you configure your browser to block all cookies and localStorage, DealGuard’s authentication mechanism cannot persist your session, and you will be unable to log in, track deals, or use the Contract &amp; Terms Checker.
          </div>
        </div>
      </section>

      {/* 5. Inquiries */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)] tracking-tight">
          5. Cookie Inquiries
        </h2>
        <p className="text-[var(--text-secondary)]">
          If you have questions regarding our use of cookies or tracking technologies, please contact our privacy compliance team at{' '}
          <a href="mailto:privacy@dealguard.app" className="text-[var(--accent)] underline font-medium">
            privacy@dealguard.app
          </a>{' '}
          or view our <Link to="/privacy" className="text-[var(--text-primary)] font-medium underline">Privacy Policy</Link>.
        </p>
      </section>
    </LegalLayout>
  );
};
