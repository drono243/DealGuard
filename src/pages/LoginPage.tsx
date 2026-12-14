import React, { useState, useEffect } from 'react';
import { ShieldCheck, ArrowRight, Lock, Mail, AlertCircle, Clock, CreditCard, Sparkles } from 'lucide-react';
import { useAuth, getAndClearPostAuthRedirect } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from '../components/ThemeToggle';

export const LoginPage: React.FC = () => {
  const { user, loading: authLoading, signInWithEmail, signInWithGoogle, resendVerificationEmail, isConfigured } = useAuth();
  const { loading: subLoading, isPremium } = useSubscription();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsVerificationHelp, setNeedsVerificationHelp] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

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

  useEffect(() => {
    if (!authLoading && user) {
      if (subLoading) return;

      // Existing subscribed users go to their intended protected page (or /app); accounts without active trial/sub go to /activate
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
    setNeedsVerificationHelp(false);
    setResendNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const { error, code } = await signInWithEmail(trimmedEmail, password);

      if (error) {
        const lower = error.toLowerCase();
        if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
          setErrorMessage('Invalid email or password. Please double check and try again.');
        } else if (code === 'EMAIL_NOT_CONFIRMED' || lower.includes('email not confirmed') || lower.includes('verify your email')) {
          setErrorMessage('Please verify your email address before signing in. Check your inbox or spam folder.');
          setNeedsVerificationHelp(true);
        } else {
          setErrorMessage(error);
        }
      }
    } finally {
      setLoading(false);
    }
    // Navigation is automatically governed by the useEffect subscription check above
  };

  const handleResendFromLogin = async () => {
    setResendLoading(true);
    setResendNotice(null);
    const { error } = await resendVerificationEmail(email.trim().toLowerCase());
    setResendLoading(false);
    setResendNotice(
      error || 'If an unconfirmed account exists for this email, a fresh verification link has been sent.'
    );
  };

  const handleGoogleSignIn = async () => {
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
              to="/signup"
              className="text-xs sm:text-sm font-medium text-zinc-400 hover:text-white transition-colors"
            >
              Don't have an account? <span className="text-zinc-200 underline underline-offset-4">Sign up</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Two-Column Layout */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          
          {/* Left Column: Product Statement & Visual Element */}
          <div className="lg:col-span-6 space-y-8 hidden lg:block">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-white/[0.08] text-[11px] font-mono text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>DealGuard SaaS MVP</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
                Your deals deserve better than a spreadsheet.
              </h1>

              <p className="text-base text-zinc-400 leading-relaxed max-w-md">
                Track payments, usage rights and brand follow-ups in one place.
              </p>
            </div>

            {/* Subtle Realistic DealGuard Visual Widget */}
            <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] p-5 shadow-2xl shadow-black/70 space-y-3 max-w-md">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] text-xs">
                <span className="font-mono text-zinc-400 uppercase tracking-wider text-[10px]">Active Deal Tracker</span>
                <span className="text-emerald-400 font-mono text-[11px]">3 Alerts Protected</span>
              </div>

              {/* Sample Mini Rows */}
              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.05] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5 text-rose-400" />
                  <div>
                    <div className="font-medium text-zinc-200">ApexTech</div>
                    <div className="text-[10px] text-zinc-500 font-mono">Invoice overdue by 4 days</div>
                  </div>
                </div>
                <span className="text-rose-400 font-mono font-medium text-xs">₹45,000</span>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.05] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <div>
                    <div className="font-medium text-zinc-200">Lumina Glow</div>
                    <div className="text-[10px] text-zinc-500 font-mono">Usage rights expire in 6 days</div>
                  </div>
                </div>
                <span className="text-amber-400 font-mono font-medium text-[11px]">Paid Ads</span>
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.05] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                  <div>
                    <div className="font-medium text-zinc-200">NovaSkin</div>
                    <div className="text-[10px] text-zinc-500 font-mono">Check in on agreement review</div>
                  </div>
                </div>
                <span className="text-blue-400 font-mono font-medium text-[11px]">Follow up today</span>
              </div>
            </div>
          </div>

          {/* Right Column: Login Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="rounded-2xl bg-[#0d0f14]/90 border border-white/[0.08] p-7 sm:p-9 shadow-2xl shadow-black/80 backdrop-blur-xl">
              <div className="space-y-1.5 mb-7">
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Welcome back
                </h2>
                <p className="text-sm text-zinc-400">
                  Sign in to your DealGuard account.
                </p>
              </div>

              {/* Notice if Supabase keys not set (development only) */}
              {!isConfigured && !import.meta.env.PROD && (
                <div className="mb-5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <span className="font-semibold">Local Sandbox Mode:</span> Supabase variables (<code className="font-mono text-[10px]">VITE_SUPABASE_URL</code>) are not yet configured in environment. You can sign in with any email/password to test the full app!
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div className="mb-5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{errorMessage}</span>
                  </div>
                  {needsVerificationHelp && (
                    <div className="pl-6 space-y-1.5">
                      <button
                        type="button"
                        onClick={handleResendFromLogin}
                        disabled={resendLoading}
                        className="text-xs font-medium text-white underline underline-offset-4 hover:text-zinc-200 disabled:opacity-50"
                      >
                        {resendLoading ? 'Sending verification link...' : 'Resend verification email'}
                      </button>
                      {resendNotice && (
                        <p className="text-[11px] text-zinc-300">{resendNotice}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <input
                      id="login-email"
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
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-zinc-300">
                      Password
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-900/90 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-400 transition-colors"
                    />
                    <Lock className="w-4 h-4 text-zinc-500 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>

                <button
                  id="login-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-2.5 px-4 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-sm flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none shadow-sm"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-3.5 h-3.5 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </span>
                  ) : (
                    <>
                      <span>Sign in</span>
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
                id="login-google-btn"
                type="button"
                onClick={handleGoogleSignIn}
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
                  to="/signup"
                  className="text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  Don't have an account? <span className="text-zinc-200 font-medium underline underline-offset-4">Sign up</span>
                </Link>
              </div>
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
