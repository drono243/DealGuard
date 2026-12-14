import React from 'react';
import {
  ShieldCheck,
  ArrowLeft,
  Lock,
  FileText,
  RotateCcw,
  Cookie,
  AlertTriangle,
  Copyright,
  ShieldAlert,
  Mail,
  Scale,
} from 'lucide-react';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from './ThemeToggle';

export interface LegalTab {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
}

export const LEGAL_TABS: LegalTab[] = [
  { path: '/privacy', label: 'Privacy Policy', icon: Lock, description: 'Data protection & security' },
  { path: '/terms', label: 'Terms of Service', icon: FileText, description: 'Rules & service conditions' },
  { path: '/refund-policy', label: 'Refund & Cancellation', icon: RotateCcw, description: 'Trials, subscriptions & refunds' },
  { path: '/cookie-policy', label: 'Cookie Policy', icon: Cookie, description: 'Storage, tokens & cookies' },
  { path: '/disclaimer', label: 'Disclaimer', icon: AlertTriangle, description: 'Informational use & non-legal advice' },
  { path: '/copyright', label: 'Copyright & IP', icon: Copyright, description: 'Creator ownership & platform IP' },
  { path: '/acceptable-use', label: 'Acceptable Use', icon: ShieldAlert, description: 'Permitted conduct & platform rules' },
  { path: '/legal-contact', label: 'Legal & Contact', icon: Mail, description: 'Direct legal contact directory' },
];

interface LegalLayoutProps {
  children: React.ReactNode;
  currentPath: string;
  badgeText: string;
  title: string;
  lastUpdated?: string;
  summaryText?: string;
}

export const LegalLayout: React.FC<LegalLayoutProps> = ({
  children,
  currentPath,
  badgeText,
  title,
  lastUpdated = 'September 2026',
  summaryText,
}) => {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col justify-between">
      {/* Top Header */}
      <header className="py-4 px-4 sm:px-6 border-b border-[var(--border)] bg-[var(--bg-surface)] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-[var(--text-primary)]"
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-[15px] tracking-[-0.015em] text-[var(--text-primary)] leading-tight">
                DealGuard
              </span>
              <span className="text-[12px] text-[var(--text-muted)] hidden sm:inline">
                Legal &amp; governance
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              to="/legal-contact"
              className="hidden md:inline-flex dg-btn dg-btn-secondary dg-btn-sm"
            >
              <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Contact legal</span>
            </Link>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="dg-btn dg-btn-secondary dg-btn-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Back to home</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sub-nav / Policy Tabs Bar */}
      <div className="border-b border-[var(--border)] bg-[var(--bg-surface-raised)] sticky top-[65px] z-30 overflow-x-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <nav className="flex items-center gap-1 py-2 text-[13px] font-medium min-w-max">
            {LEGAL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                currentPath === tab.path ||
                currentPath === `${tab.path}/` ||
                (tab.path !== '/' && currentPath.startsWith(tab.path));

              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--accent)] font-semibold border border-[var(--border)] shadow-[var(--shadow-card)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 py-10 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Page Title Block */}
          <div className="space-y-3">
            <span className="dg-badge dg-badge-neutral">
              <Scale className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{badgeText}</span>
            </span>
            <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.02em] leading-[1.18] text-[var(--text-primary)]">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-[var(--text-muted)]">
              <span>Last updated: {lastUpdated}</span>
              <span>·</span>
              <span>DealGuard Inc.</span>
              <span>·</span>
              <span>Creator protection &amp; compliance</span>
            </div>
            {summaryText && (
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--accent)] pl-4 py-1 bg-[var(--accent-soft)] rounded-r-lg">
                {summaryText}
              </p>
            )}
          </div>

          {/* Critical Non-Legal Advice Banner */}
          <div className="p-4 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[13px] text-[var(--warning-text)] space-y-1.5 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Important notice: software &amp; informational tooling only</span>
            </div>
            <p className="opacity-95">
              DealGuard is a creator business management, invoice tracking, and contract analysis software application. DealGuard is{' '}
              <strong className="font-semibold">not a law firm and does not provide legal advice</strong>. AI-assisted contract insights, clause breakdowns, and risk assessments are strictly informational and do not create an attorney-client relationship. Creators must consult a licensed attorney before signing or agreeing to legally binding agreements.
            </p>
          </div>

          {/* Policy Document Body */}
          <div className="space-y-8 text-[15px] text-[var(--text-secondary)] leading-[1.65] legal-prose">
            {children}
          </div>

          {/* Bottom Navigation & Legal Index */}
          <div className="pt-8 border-t border-[var(--border)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="dg-btn dg-btn-secondary dg-btn-sm self-start sm:self-auto"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--text-muted)]" />
                <span>Return to homepage</span>
              </button>
              <div className="flex items-center gap-3 text-[13px] text-[var(--text-muted)]">
                <Link to="/legal-contact" className="hover:text-[var(--text-primary)] underline underline-offset-4">
                  Contact legal department
                </Link>
                <span>·</span>
                <Link to="/privacy" className="hover:text-[var(--text-primary)] underline underline-offset-4">
                  Privacy
                </Link>
                <span>·</span>
                <Link to="/terms" className="hover:text-[var(--text-primary)] underline underline-offset-4">
                  Terms
                </Link>
              </div>
            </div>

            {/* Quick Links Grid */}
            <div className="dg-card p-5">
              <p className="text-[14px] font-semibold text-[var(--text-primary)] mb-3">
                All DealGuard legal policies
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[13px]">
                {LEGAL_TABS.map((t) => (
                  <Link
                    key={t.path}
                    to={t.path}
                    className={`p-2.5 rounded-lg transition-colors border ${
                      currentPath === t.path
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-medium'
                        : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] border-[var(--border)]'
                    }`}
                  >
                    <div className="truncate">{t.label}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-[var(--border)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-muted)]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span>© {new Date().getFullYear()} DealGuard Inc. All rights reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-4 text-[var(--text-secondary)]">
            <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy</Link>
            <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms</Link>
            <Link to="/refund-policy" className="hover:text-[var(--text-primary)] transition-colors">Refunds</Link>
            <Link to="/cookie-policy" className="hover:text-[var(--text-primary)] transition-colors">Cookies</Link>
            <Link to="/disclaimer" className="hover:text-[var(--text-primary)] transition-colors">Disclaimer</Link>
            <Link to="/copyright" className="hover:text-[var(--text-primary)] transition-colors">Copyright</Link>
            <Link to="/acceptable-use" className="hover:text-[var(--text-primary)] transition-colors">Acceptable Use</Link>
            <Link to="/legal-contact" className="hover:text-[var(--text-primary)] transition-colors">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
