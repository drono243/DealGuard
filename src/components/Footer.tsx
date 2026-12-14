import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Link } from '../contexts/RouterContext';

export const Footer: React.FC = () => {
  return (
    <footer className="py-14 sm:py-16 border-t border-[var(--border)] bg-[var(--bg-surface)] text-[13px]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          {/* Brand Info */}
          <div>
            <div className="flex items-center gap-2.5 text-[var(--text-primary)]">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
                <ShieldCheck className="w-4 h-4" strokeWidth={2} />
              </div>
              <span className="font-semibold text-[15px] tracking-[-0.015em] text-[var(--text-primary)]">
                DealGuard
              </span>
            </div>
            <p className="mt-2 text-[var(--text-muted)]">
              Keep your creator business in check.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[var(--text-secondary)] text-[13px]">
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">
              Product
            </a>
            <a href="#pricing" className="hover:text-[var(--text-primary)] transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">
              FAQ
            </a>
            <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">
              Terms
            </Link>
            <Link to="/refund-policy" className="hover:text-[var(--text-primary)] transition-colors">
              Refunds
            </Link>
            <Link to="/cookie-policy" className="hover:text-[var(--text-primary)] transition-colors">
              Cookies
            </Link>
            <Link to="/disclaimer" className="hover:text-[var(--text-primary)] transition-colors">
              Disclaimer
            </Link>
            <Link to="/copyright" className="hover:text-[var(--text-primary)] transition-colors">
              Copyright
            </Link>
            <Link to="/acceptable-use" className="hover:text-[var(--text-primary)] transition-colors">
              Acceptable Use
            </Link>
            <Link to="/legal-contact" className="hover:text-[var(--text-primary)] transition-colors">
              Legal / Contact
            </Link>
          </nav>
        </div>

        {/* Bottom copyright */}
        <div className="mt-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
          <span>© {new Date().getFullYear()} DealGuard Inc. All rights reserved.</span>
          <span>Designed for modern creators</span>
        </div>
      </div>
    </footer>
  );
};
