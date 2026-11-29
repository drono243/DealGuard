import React, { useState, useEffect } from 'react';
import { ArrowRight, ShieldCheck, ChevronDown, User, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  onOpenStartFree: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenStartFree }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const { user } = useAuth();
  const { isPremium } = useSubscription();
  const { navigate } = useRouter();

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
          ? 'bg-[#090a0d]/85 backdrop-blur-md border-b border-white/[0.07] py-3.5 shadow-sm shadow-black/40'
          : 'bg-transparent border-b border-transparent py-5'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between">
        {/* Left: Wordmark */}
        <Link
          to="/"
          id="navbar-logo"
          className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors"
        >
          <div className="w-6 h-6 rounded flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.2} />
          </div>
          <span className="font-semibold text-[15px] tracking-tight text-zinc-100">
            DealGuard
          </span>
        </Link>

        {/* Center / Navigation Links with Three Represented Features */}
        <nav id="navbar-links" className="hidden md:flex items-center gap-7 text-[13px] text-zinc-400 font-medium">
          <a
            href="#how-it-works"
            className="hover:text-zinc-200 transition-colors duration-150"
          >
            How It Works
          </a>

          {/* Features Dropdown representing the 3 solutions */}
          <div
            className="relative group py-1"
            onMouseEnter={() => setFeaturesOpen(true)}
            onMouseLeave={() => setFeaturesOpen(false)}
          >
            <a
              href="#features-payments"
              className="inline-flex items-center gap-1 hover:text-zinc-200 transition-colors duration-150"
            >
              <span>Features</span>
              <ChevronDown className="w-3 h-3 text-zinc-500 group-hover:text-zinc-300 transition-transform group-hover:rotate-180" />
            </a>

            <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2 w-44 hidden group-hover:block transition-all z-50">
              <div className="rounded-lg bg-[#0e1017] border border-white/[0.1] p-1.5 shadow-xl shadow-black/70">
                <a
                  href="#features-payments"
                  className="block px-3 py-2 rounded text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors"
                >
                  Payments
                </a>
                <a
                  href="#features-usage"
                  className="block px-3 py-2 rounded text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors"
                >
                  Usage Rights
                </a>
                <a
                  href="#features-followups"
                  className="block px-3 py-2 rounded text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors"
                >
                  Follow-ups
                </a>
                <a
                  href="#features-contract-checker"
                  className="block px-3 py-2 rounded text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors"
                >
                  Contract & Terms Checker
                </a>
              </div>
            </div>
          </div>

          <a
            href="#pricing"
            className="hover:text-zinc-200 transition-colors duration-150"
          >
            Pricing
          </a>
          <Link
            to="/activate"
            id="nav-activate-link"
            className="hover:text-white text-zinc-300 transition-colors duration-150"
          >
            Free Trial
          </Link>
          <a
            href="#faq"
            className="hover:text-zinc-200 transition-colors duration-150"
          >
            FAQ
          </a>
        </nav>

        {/* Right Auth / CTA buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {user ? (
            isPremium ? (
              <Link
                to="/app"
                id="nav-dashboard-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13px] font-medium text-zinc-100 bg-zinc-800/90 border border-white/[0.12] hover:bg-zinc-700 hover:text-white transition-all shadow-sm active:scale-[0.98]"
              >
                <User className="w-3.5 h-3.5 text-zinc-300" />
                <span>Dashboard</span>
                <ArrowRight className="w-3 h-3 text-zinc-400" />
              </Link>
            ) : (
              <Link
                to="/activate"
                id="nav-activate-trial-btn"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13px] font-medium text-zinc-950 bg-white hover:bg-zinc-200 transition-all shadow-sm active:scale-[0.98]"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Activate Trial</span>
                <ArrowRight className="w-3 h-3 text-zinc-950" />
              </Link>
            )
          ) : (
            <>
              <Link
                to="/login"
                id="nav-login-btn"
                className="text-[13px] font-medium text-zinc-400 hover:text-white transition-colors px-2 py-1"
              >
                Log in
              </Link>
              <button
                id="nav-start-free-btn"
                onClick={onOpenStartFree}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13px] font-medium text-zinc-200 bg-zinc-900/90 border border-white/[0.12] hover:border-zinc-500/60 hover:bg-zinc-800/90 hover:text-white transition-all duration-150 active:scale-[0.98]"
              >
                <span>Start Free</span>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
