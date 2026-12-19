import React, { useState, useEffect } from 'react';
import { ArrowRight, ShieldCheck, ChevronDown, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { Link } from '../contexts/RouterContext';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  onOpenStartFree: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenStartFree }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { user } = useAuth();
  const { isPremium } = useSubscription();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      id="main-navbar"
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isScrolled
          ? 'bg-[var(--bg-surface)] border-b border-[var(--border)] py-3.5 shadow-[var(--shadow-card)]'
          : 'bg-transparent border-b border-transparent py-4 sm:py-5'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Wordmark */}
        <Link
          to="/"
          id="navbar-logo"
          className="flex items-center gap-2.5 group text-[var(--text-primary)] transition-colors"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
            <ShieldCheck className="w-4 h-4" strokeWidth={2} />
          </div>
          <span className="font-semibold text-[16px] tracking-[-0.015em] text-[var(--text-primary)]">
            DealGuard
          </span>
        </Link>

        {/* Center Navigation Links */}
        <nav
          id="navbar-links"
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-7 text-[14px] text-[var(--text-secondary)] font-medium"
        >
          <a
            href="#how-it-works"
            className="hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            How it works
          </a>

          {/* Features Dropdown */}
          <div className="relative group py-1">
            <a
              href="#features-payments"
              className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors duration-150"
            >
              <span>Features</span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-transform group-hover:rotate-180" />
            </a>

            <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2 w-52 hidden group-hover:block z-50">
              <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] p-1.5 shadow-[var(--shadow-modal)]">
                <a
                  href="#features-payments"
                  className="block px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                >
                  Payments
                </a>
                <a
                  href="#features-usage"
                  className="block px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                >
                  Usage rights
                </a>
                <a
                  href="#features-followups"
                  className="block px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                >
                  Follow-ups
                </a>
                <a
                  href="#features-contract-checker"
                  className="block px-3 py-2 rounded-lg text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                >
                  Contract &amp; terms checker
                </a>
              </div>
            </div>
          </div>

          <a
            href="#pricing"
            className="hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            Pricing
          </a>
          <Link
            to="/activate"
            id="nav-activate-link"
            className="hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            Free trial
          </Link>
          <a
            href="#faq"
            className="hover:text-[var(--text-primary)] transition-colors duration-150"
          >
            FAQ
          </a>
        </nav>

        {/* Right Auth / CTA buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle />
          {user ? (
            isPremium ? (
              <Link
                to="/app"
                id="nav-dashboard-btn"
                className="dg-btn dg-btn-secondary dg-btn-sm"
              >
                <User className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </Link>
            ) : (
              <Link
                to="/activate"
                id="nav-activate-trial-btn"
                className="dg-btn dg-btn-primary dg-btn-sm"
              >
                <span>Activate trial</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )
          ) : (
            <>
              <Link
                to="/login"
                id="nav-login-btn"
                className="dg-btn dg-btn-ghost dg-btn-sm"
              >
                Log in
              </Link>
              <button
                id="nav-start-free-btn"
                onClick={onOpenStartFree}
                className="dg-btn dg-btn-primary dg-btn-sm"
              >
                <span>Start free</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
