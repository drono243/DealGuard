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
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col justify-between selection:bg-[#2d1b18] selection:text-[#ffedd5]">
      {/* Top Header */}
      <header className="py-4 px-4 sm:px-6 border-b border-white/[0.06] bg-[#090a0d]/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors"
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors shadow-sm">
              <ShieldCheck className="w-4 h-4 text-zinc-300" strokeWidth={2.2} />
            </div>
            <div className="flex flex-col">
              <span className="font-semibold text-[15px] tracking-tight text-zinc-100 leading-tight">
                DealGuard
              </span>
              <span className="text-[10px] text-zinc-400 font-mono hidden sm:inline">
                Legal & Governance
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/legal-contact"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-white/[0.06] transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-zinc-400" />
              <span>Contact Legal</span>
            </Link>
            <button
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 border border-white/[0.08] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sub-nav / Policy Tabs Bar */}
      <div className="border-b border-white/[0.06] bg-[#0c0e12]/80 backdrop-blur-sm sticky top-[61px] z-30 overflow-x-auto scrollbar-none">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <nav className="flex items-center gap-1 py-2 text-xs font-medium min-w-max">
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-all ${
                    isActive
                      ? 'bg-zinc-800 text-white font-semibold shadow-sm border border-white/[0.1]'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-400' : 'text-zinc-400'}`} />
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800/80 border border-white/[0.08] text-zinc-300 text-xs font-mono">
              <Scale className="w-3.5 h-3.5 text-zinc-400" />
              <span>{badgeText}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 font-mono">
              <span>Last updated: {lastUpdated}</span>
              <span>•</span>
              <span>DealGuard Inc.</span>
              <span>•</span>
              <span className="text-zinc-400">Creator Protection & Compliance</span>
            </div>
            {summaryText && (
              <p className="text-sm text-zinc-300 leading-relaxed border-l-2 border-amber-500/50 pl-3.5 py-1 bg-amber-500/[0.03] rounded-r-md">
                {summaryText}
              </p>
            )}
          </div>

          {/* Critical Non-Legal Advice Banner */}
          <div className="p-4 rounded-xl bg-zinc-900/60 border border-amber-500/20 text-xs text-zinc-300 space-y-1.5 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Important Notice: Software & Informational Tooling Only</span>
            </div>
            <p>
              DealGuard is a creator business management, invoice tracking, and contract analysis software application. DealGuard is <strong className="text-white">not a law firm and does not provide legal advice</strong>. AI-assisted contract insights, clause breakdowns, and risk assessments are strictly informational and do not create an attorney-client relationship. Creators must consult a licensed attorney before signing or agreeing to legally binding agreements.
            </p>
          </div>

          {/* Policy Document Body */}
          <div className="space-y-8 text-sm text-zinc-300 leading-relaxed">
            {children}
          </div>

          {/* Bottom Navigation & Legal Index */}
          <div className="pt-8 border-t border-white/[0.08] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-800 text-white text-xs font-medium hover:bg-zinc-700 transition-colors self-start sm:self-auto"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Homepage</span>
              </button>
              <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono">
                <Link to="/legal-contact" className="hover:text-zinc-200 transition-colors underline">
                  Contact Legal Department
                </Link>
                <span>•</span>
                <Link to="/privacy" className="hover:text-zinc-200 transition-colors underline">
                  Privacy
                </Link>
                <span>•</span>
                <Link to="/terms" className="hover:text-zinc-200 transition-colors underline">
                  Terms
                </Link>
              </div>
            </div>

            {/* Quick Links Grid to other legal documents */}
            <div className="p-4 rounded-xl bg-zinc-900/40 border border-white/[0.06]">
              <p className="text-xs font-semibold text-zinc-200 uppercase tracking-wider mb-3">
                All DealGuard Legal Policies
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {LEGAL_TABS.map((t) => (
                  <Link
                    key={t.path}
                    to={t.path}
                    className={`p-2 rounded-lg transition-colors border ${
                      currentPath === t.path
                        ? 'bg-zinc-800 text-white border-white/[0.12]'
                        : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border-white/[0.04]'
                    }`}
                  >
                    <div className="font-medium truncate">{t.label}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 px-6 border-t border-white/[0.06] bg-[#07080a] text-xs text-zinc-500 font-mono">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span>© {new Date().getFullYear()} DealGuard Inc. All rights reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-4 text-zinc-400">
            <Link to="/privacy" className="hover:text-zinc-200 transition-colors">Privacy</Link>
            <Link to="/terms" className="hover:text-zinc-200 transition-colors">Terms</Link>
            <Link to="/refund-policy" className="hover:text-zinc-200 transition-colors">Refunds</Link>
            <Link to="/cookie-policy" className="hover:text-zinc-200 transition-colors">Cookies</Link>
            <Link to="/disclaimer" className="hover:text-zinc-200 transition-colors">Disclaimer</Link>
            <Link to="/copyright" className="hover:text-zinc-200 transition-colors">Copyright</Link>
            <Link to="/acceptable-use" className="hover:text-zinc-200 transition-colors">Acceptable Use</Link>
            <Link to="/legal-contact" className="hover:text-zinc-200 transition-colors">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
