import React, { useState, useEffect } from 'react';
import { ShieldCheck, ArrowRight, Lock, Mail, AlertCircle, Clock, CreditCard } from 'lucide-react';
import { useAuth, getAndClearPostAuthRedirect } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { ThemeToggle } from '../components/ThemeToggle';

export const LoginPage: React.FC = () => {
  const { user, loading: authLoading, signInWithEmail, signInWithGoogle, resendVerificationEmail, isConfigured, isUnreachable } = useAuth();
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
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col justify-between">
      {/* Top Header */}
      <header className="py-4 px-4 sm:px-6 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-[var(--text-primary)]">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            </div>
            <span className="font-semibold text-[15px] tracking-[-0.015em] text-[var(--text-primary)]">
              DealGuard
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/signup"
              className="text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Don't have an account?{' '}
              <span className="text-[var(--accent)] font-semibold underline underline-offset-4">
                Sign up
              </span>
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
              <span className="dg-badge dg-badge-accent">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Creator workspace</span>
              </span>

              <h1 className="text-[32px] sm:text-[36px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.18]">
                Your deals deserve better than a spreadsheet.
              </h1>

              <p className="text-[15px] text-[var(--text-secondary)] leading-[1.6] max-w-md">
                Track payments, usage rights and brand follow-ups in one place.
              </p>
            </div>

            {/* DealGuard Visual Widget */}
            <div className="dg-card p-5 space-y-3 max-w-md">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border)] text-[13px]">
                <span className="font-semibold text-[var(--text-primary)]">Active deal tracker</span>
                <span className="dg-badge dg-badge-success tabular-nums">3 alerts protected</span>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border)] flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-4 h-4 text-[var(--danger-text)] shrink-0" />
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">ApexTech</div>
                    <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                      Invoice overdue by 4 days
                    </div>
                  </div>
                </div>
                <span className="text-[var(--danger-text)] font-semibold tabular-nums">₹45,000</span>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border)] flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--warning-text)] shrink-0" />
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">Lumina Glow</div>
                    <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                      Usage rights expire in 6 days
                    </div>
                  </div>
                </div>
                <span className="dg-badge dg-badge-warning">Paid ads</span>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border)] flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">NovaSkin</div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      Check in on agreement review
                    </div>
                  </div>
                </div>
                <span className="dg-badge dg-badge-accent">Follow up today</span>
              </div>
            </div>
          </div>

          {/* Right Column: Login Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="dg-card p-6 sm:p-8">
              <div className="space-y-1.5 mb-7">
                <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  Welcome back
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  Sign in to your DealGuard account.
                </p>
              </div>

              {/* Notice if Supabase keys not set (development only) */}
              {!isConfigured && !import.meta.env.PROD && (
                <div className="mb-5 p-3.5 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[13px] text-[var(--warning-text)] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Local sandbox mode:</span> Supabase variables (<code className="text-[12px]">VITE_SUPABASE_URL</code>) are not yet configured in environment. You can sign in with any email/password to test the full app.
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMessage && (
                <div role="alert" className="mb-5 p-3.5 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[13px] text-[var(--danger-text)] space-y-2">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {needsVerificationHelp && (
                    <div className="pl-6 space-y-1.5">
                      <button
                        type="button"
                        onClick={handleResendFromLogin}
                        disabled={resendLoading}
                        className="text-[13px] font-medium underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                      >
                        {resendLoading ? 'Sending verification link...' : 'Resend verification email'}
                      </button>
                      {resendNotice && (
                        <p className="text-[12px] opacity-90">{resendNotice}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="dg-label mb-1.5">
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
                      className="dg-input pr-10"
                    />
                    <Mail className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="dg-label">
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
                      className="dg-input pr-10"
                    />
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <button
                  id="login-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="dg-btn dg-btn-primary w-full mt-2"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                  <div className="w-full border-t border-[var(--border)]" />
                </div>
                <span className="relative px-3 bg-[var(--bg-surface)] text-[12px] text-[var(--text-muted)]">
                  or
                </span>
              </div>

              {/* Continue with Google */}
              <button
                id="login-google-btn"
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
                className="dg-btn dg-btn-secondary w-full"
              >
                {googleLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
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

              {isUnreachable && (
                <p className="mt-2.5 text-[12px] text-[var(--warning-text)] text-center leading-relaxed">
                  Google sign-in may not work on your network. Use email and password.
                </p>
              )}

              <div className="mt-7 text-center">
                <Link
                  to="/signup"
                  className="text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Don't have an account?{' '}
                  <span className="text-[var(--accent)] font-medium underline underline-offset-4">
                    Sign up
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="py-4 px-6 border-t border-[var(--border)] bg-[var(--bg-surface)] text-center text-[12px] text-[var(--text-muted)]">
        DealGuard · Dedicated deal, payment &amp; usage management for creators
      </footer>
    </div>
  );
};
