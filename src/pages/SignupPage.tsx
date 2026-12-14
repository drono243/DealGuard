import React, { useState, useEffect } from 'react';
import { ShieldCheck, ArrowRight, Lock, Mail, User, AlertCircle } from 'lucide-react';
import { useAuth, getAndClearPostAuthRedirect } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from '../components/ThemeToggle';

export const SignupPage: React.FC = () => {
  const { user, loading: authLoading, signUpWithEmail, signInWithGoogle, resendVerificationEmail, isConfigured } = useAuth();
  const { loading: subLoading, isPremium } = useSubscription();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      const saved = localStorage.getItem('dealguard_prefill_email') || '';
      if (saved) localStorage.removeItem('dealguard_prefill_email');
      return saved;
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    // Capture any OAuth errors returned via URL hash or search params
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash
    );
    const oauthError =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (oauthError) {
      setErrorMessage(decodeURIComponent(oauthError.replace(/\+/g, ' ')));
    }
  }, []);

  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      // If subscription check is still underway, wait
      if (subLoading) return;

      // Existing subscribed users go to their intended protected page (or /app); new/unsubscribed users must activate
      if (isPremium) {
        navigate(getAndClearPostAuthRedirect());
      } else {
        navigate('/activate');
      }
    }
  }, [user, authLoading, subLoading, isPremium, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResendMessage(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address (e.g. name@domain.com).');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter a password.');
      return;
    }

    if (password.length < 10) {
      setErrorMessage('Password must be at least 10 characters long.');
      return;
    }

    if (!confirmPassword) {
      setErrorMessage('Please re-enter your password to confirm.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please check and try again.');
      return;
    }

    setLoading(true);
    try {
      const result = await signUpWithEmail(trimmedName, trimmedEmail, password);

      if (result.error) {
        const err = result.error.toLowerCase();
        if (err.includes('rate limit') || err.includes('over_email_send_rate_limit') || err.includes('too many')) {
          setErrorMessage('Too many verification requests. Please wait a few moments or sign in if you already registered.');
        } else {
          setErrorMessage(result.error);
        }
      } else if (result.needsVerification) {
        setVerificationNotice(result.message || null);
        setVerificationSent(true);
      } else {
        // New user accounts proceed directly to trial activation
        navigate('/activate');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    setResendMessage(null);
    const { error } = await resendVerificationEmail(email.trim().toLowerCase());
    setResendLoading(false);
    if (error) {
      setResendMessage(error);
    } else {
      setResendMessage('If an unconfirmed account exists for this email, a verification link has been sent.');
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMessage(null);
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMessage(error);
        setGoogleLoading(false);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to initialize Google Sign-In.');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col justify-between selection:bg-[#2d1b18] selection:text-[#ffedd5]">
      {/* Top Header */}
      <header className="py-5 px-6 border-b border-white/[0.06] bg-[#090a0d]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group text-zinc-100 hover:text-white transition-colors">
            <div className="w-6 h-6 rounded flex items-center justify-center bg-zinc-800/80 border border-white/[0.1] text-zinc-300 group-hover:border-zinc-500/50 transition-colors">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.2} />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-zinc-100">
              DealGuard
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="text-xs sm:text-sm font-medium text-zinc-400 hover:text-white transition-colors"
            >
              Already have an account? <span className="text-zinc-200 underline underline-offset-4">Sign in</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Two-Column Layout */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          
          {/* Left Column: Product Statement & Value Proposition */}
          <div className="lg:col-span-6 space-y-6 hidden lg:block">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] font-mono text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>7-Day Cardless Trial • Zero Auto-Charge</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
                Stop losing track of brand deals and unpaid invoices.
              </h1>

              <p className="text-base text-zinc-400 leading-relaxed max-w-md">
                Create your DealGuard account to organize deliverables, watch payment deadlines, prepare polite follow-up drafts, and track usage rights windows.
              </p>
            </div>

            {/* Checklist of features */}
            <div className="space-y-3 pt-4 border-t border-white/[0.06] text-sm text-zinc-300 max-w-md">
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-[10px]">
                  ✓
                </div>
                <span>Clear payment visibility &amp; overdue tracking</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-[10px]">
                  ✓
                </div>
                <span>Paid ads &amp; organic usage rights countdowns</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 text-[10px]">
                  ✓
                </div>
                <span>Customizable follow-up drafts &amp; contract term checks</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/[0.06] max-w-md text-xs text-zinc-400 space-y-1.5">
              <div className="font-semibold text-zinc-200">How pricing works after signup</div>
              <p className="leading-relaxed">
                Start with 7 days free (no card required, ₹0 charged). Afterward, choose <strong className="text-zinc-200">Monthly (₹399/mo)</strong> or <strong className="text-zinc-200">Annual (₹3,599/yr — Save 25%)</strong> only if you want to continue.
              </p>
            </div>
          </div>

          {/* Right Column: Signup Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="rounded-2xl bg-[#0d0f14]/90 border border-white/[0.08] p-7 sm:p-9 shadow-2xl shadow-black/80 backdrop-blur-xl">
              <div className="space-y-1.5 mb-7">
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Create your DealGuard account
                </h2>
                <p className="text-sm text-zinc-400">
                  Start tracking your creator deals with real clarity.
                </p>
              </div>

              {/* Local Sandbox Mode Notice (development only) */}
              {!isConfigured && !import.meta.env.PROD && (
                <div className="mb-5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <span className="font-semibold">Local Sandbox Mode:</span> Supabase is not yet configured. You can test signup and create your first deal immediately!
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div className="mb-5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {verificationSent ? (
                <div className="space-y-5 text-center py-2 animate-in fade-in duration-300">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <Mail className="w-7 h-7" />
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-white">Check your email</h3>
                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      {verificationNotice || (
                        <>
                          If <span className="font-medium text-white">{email}</span> can be registered, we sent a confirmation link to your inbox. If you already have an account, please sign in instead.
                        </>
                      )}
                    </p>
                  </div>

                  {resendMessage && (
                    <div className="p-2.5 rounded-lg bg-zinc-800/80 border border-white/[0.08] text-xs text-zinc-300">
                      {resendMessage}
                    </div>
                  )}

                  <div className="pt-2 space-y-3">
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resendLoading}
                      className="w-full py-2.5 px-4 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/[0.1] text-xs font-medium text-white transition-colors disabled:opacity-50"
                    >
                      {resendLoading ? 'Sending email...' : 'Resend verification email'}
                    </button>

                    <Link
                      to="/login"
                      className="block w-full text-center py-2 text-xs text-zinc-400 hover:text-white transition-colors"
                    >
                      Already confirmed? Sign in &rarr;
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Full name
                  </label>
                  <div className="relative">
                    <input
                      id="signup-name"
                      type="text"
                      required
                      placeholder="Jane Doe"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition-colors"
                    />
                    <User className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <input
                      id="signup-email"
                      type="email"
                      required
                      placeholder="you@creator.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition-colors"
                    />
                    <Mail className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type="password"
                      required
                      minLength={10}
                      placeholder="At least 10 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition-colors"
                    />
                    <Lock className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Confirm password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-confirm-password"
                      type="password"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition-colors"
                    />
                    <Lock className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <button
                  id="signup-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-2.5 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-sm flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none shadow-sm"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Creating account...</span>
                    </span>
                  ) : (
                    <>
                      <span>Create account</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/[0.08]" />
                </div>
                <span className="relative px-3 bg-[#0d0f14] text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
                  or
                </span>
              </div>

              {/* Continue with Google */}
              <button
                id="signup-google-btn"
                type="button"
                onClick={handleGoogleSignUp}
                disabled={googleLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-white/[0.1] text-sm text-zinc-200 font-medium flex items-center justify-center gap-3 transition-colors active:scale-[0.99] disabled:opacity-50"
              >
                {googleLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-zinc-300 border-t-transparent rounded-full animate-spin" />
                    <span>Connecting to Google...</span>
                  </span>
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#EA4335"
                        d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.3 9 5 12 5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15.1s.7 5.4 1.9 7.8l3.7-2.9z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23.5c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.2L1.9 16.5C3.7 20.2 7.5 23.5 12 23.5z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="mt-7 text-center">
                <Link
                  to="/login"
                  className="text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  Already have an account? <span className="text-zinc-200 font-medium underline underline-offset-4">Sign in</span>
                </Link>
              </div>
            </>
          )}
        </div>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="py-4 px-6 border-t border-white/[0.05] text-center text-xs text-zinc-500 font-mono">
        DealGuard • Dedicated deal, payment & usage management for creators
      </footer>
    </div>
  );
};
