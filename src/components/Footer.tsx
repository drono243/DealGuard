import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="py-14 sm:py-16 border-t border-white/[0.06] bg-[#07080a] text-xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          {/* Brand Info */}
          <div>
            <div className="flex items-center gap-2 text-zinc-100">
              <div className="w-5 h-5 rounded flex items-center justify-center bg-zinc-800 border border-white/[0.08] text-zinc-300">
                <ShieldCheck className="w-3 h-3 text-zinc-300" strokeWidth={2.2} />
              </div>
              <span className="font-semibold text-sm tracking-tight text-white">
                DealGuard
              </span>
            </div>
            <p className="mt-1.5 text-zinc-400">
              Keep your creator business in check.
            </p>
          </div>

          {/* Links */}
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-zinc-400">
            <a href="#how-it-works" className="hover:text-zinc-200 transition-colors">
              Product
            </a>
            <a href="#pricing" className="hover:text-zinc-200 transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-zinc-200 transition-colors">
              FAQ
            </a>
            <a href="#privacy" onClick={(e) => { e.preventDefault(); }} className="hover:text-zinc-200 transition-colors">
              Privacy
            </a>
            <a href="#terms" onClick={(e) => { e.preventDefault(); }} className="hover:text-zinc-200 transition-colors">
              Terms
            </a>
            <a href="mailto:contact@dealguard.app" className="hover:text-zinc-200 transition-colors">
              Contact
            </a>
          </nav>
        </div>

        {/* Bottom copyright */}
        <div className="mt-10 pt-6 border-t border-white/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-zinc-400 font-mono">
          <span>© {new Date().getFullYear()} DealGuard Inc. All rights reserved.</span>
          <span>Designed for modern creators</span>
        </div>
      </div>
    </footer>
  );
};
