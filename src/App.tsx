/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useRouter, Link } from './contexts/RouterContext';
import { useAuth, savePostAuthRedirect } from './contexts/AuthContext';
import { useSubscription } from './contexts/SubscriptionContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotFoundPage } from './components/NotFoundPage';
import { AlertCircle } from 'lucide-react';

// Eager landing page components
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { ProblemSection } from './components/ProblemSection';
import { PaymentDashboard } from './components/PaymentDashboard';
import { UsageDashboard } from './components/UsageDashboard';
import { FollowUpDashboard } from './components/FollowUpDashboard';
import { ContractTermsSection } from './components/ContractTermsSection';
import { HowItWorks } from './components/HowItWorks';
import { ProductPreview } from './components/ProductPreview';
import { DifferentiatorSection } from './components/DifferentiatorSection';
import { Pricing } from './components/Pricing';
import { FAQ } from './components/FAQ';
import { CTA } from './components/CTA';
import { Footer } from './components/Footer';
import { StartFreeModal } from './components/StartFreeModal';

// Lazy-loaded auth, activation, legal, and /app views
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })));
const ActivatePage = lazy(() => import('./pages/ActivatePage').then((m) => ({ default: m.ActivatePage })));

const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage').then((m) => ({ default: m.RefundPolicyPage })));
const CookiePolicyPage = lazy(() => import('./pages/CookiePolicyPage').then((m) => ({ default: m.CookiePolicyPage })));
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage').then((m) => ({ default: m.DisclaimerPage })));
const CopyrightPage = lazy(() => import('./pages/CopyrightPage').then((m) => ({ default: m.CopyrightPage })));
const AcceptableUsePage = lazy(() => import('./pages/AcceptableUsePage').then((m) => ({ default: m.AcceptableUsePage })));
const LegalContactPage = lazy(() => import('./pages/LegalContactPage').then((m) => ({ default: m.LegalContactPage })));

const AppLayout = lazy(() => import('./components/AppLayout').then((m) => ({ default: m.AppLayout })));
const OverviewView = lazy(() => import('./pages/app/OverviewView').then((m) => ({ default: m.OverviewView })));
const DealsView = lazy(() => import('./pages/app/DealsView').then((m) => ({ default: m.DealsView })));
const DealDetailView = lazy(() => import('./pages/app/DealDetailView').then((m) => ({ default: m.DealDetailView })));
const PaymentsView = lazy(() => import('./pages/app/PaymentsView').then((m) => ({ default: m.PaymentsView })));
const UsageRightsView = lazy(() => import('./pages/app/UsageRightsView').then((m) => ({ default: m.UsageRightsView })));
const FollowUpsView = lazy(() => import('./pages/app/FollowUpsView').then((m) => ({ default: m.FollowUpsView })));
const SettingsView = lazy(() => import('./pages/app/SettingsView').then((m) => ({ default: m.SettingsView })));
const TermsCheckerView = lazy(() => import('./pages/app/TermsCheckerView').then((m) => ({ default: m.TermsCheckerView })));
const ContentAnalyzerView = lazy(() => import('./pages/app/ContentAnalyzerView').then((m) => ({ default: m.ContentAnalyzerView })));

const RouteFallback: React.FC<{ fullScreen?: boolean }> = ({ fullScreen = true }) => (
  <div
    className={`${
      fullScreen ? 'min-h-screen' : 'min-h-[50vh]'
    } bg-[var(--bg-page)] flex items-center justify-center`}
  >
    <div className="space-y-3 text-center">
      <div
        className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto"
        aria-hidden="true"
      />
      <p className="text-[13px] text-[var(--text-muted)]">Loading...</p>
    </div>
  </div>
);

export default function App() {
  const { path, navigate } = useRouter();
  const { user, loading: authLoading, isUnreachable, retryConnection } = useAuth();
  const { isPremium, loading: subLoading } = useSubscription();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleLandingCTA = () => {
    if (!user) {
      navigate('/signup');
    } else if (isPremium) {
      navigate('/app');
    } else {
      navigate('/activate');
    }
  };

  // Restrained IntersectionObserver for smooth scroll-reveal on landing page
  useEffect(() => {
    if (path !== '/' && !path.startsWith('/#')) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('opacity-100', 'translate-y-0');
            entry.target.classList.remove('opacity-0', 'translate-y-6');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: null,
        rootMargin: '0px 0px -60px 0px',
        threshold: 0.1,
      }
    );

    const revealElements = document.querySelectorAll('.scroll-reveal');
    revealElements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [path]);

  // Preserve OAuth error parameters if Supabase redirects to `/` or `/app`
  useEffect(() => {
    if (path === '/login' || path === '/signup' || path === '/activate') return;
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash
      );
      const oauthError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (oauthError && !user && !authLoading) {
        navigate(`/login?error_description=${encodeURIComponent(oauthError)}`);
      }
    } catch {}
  }, [path, user, authLoading, navigate]);

  // Protected route & subscription gate redirects (in useEffect so render stays pure)
  useEffect(() => {
    if (!path.startsWith('/app')) return;
    if (authLoading) return;

    if (!user) {
      if (isUnreachable) return;
      savePostAuthRedirect(path);
      navigate('/login');
      return;
    }

    const isSettingsPage = path === '/app/settings' || path === '/app/settings/';
    if (!subLoading && !isPremium && !isSettingsPage) {
      savePostAuthRedirect(path);
      navigate('/activate');
    }
  }, [path, user, authLoading, isUnreachable, subLoading, isPremium, navigate]);

  const wrapRoute = (node: React.ReactNode, fullScreen = true) => (
    <ErrorBoundary key={path} scope="route" onGoHome={() => navigate('/')}>
      <Suspense fallback={<RouteFallback fullScreen={fullScreen} />}>
        {node}
      </Suspense>
    </ErrorBoundary>
  );

  // Dedicated Subscription Activation Page
  if (path === '/activate') {
    return wrapRoute(<ActivatePage />);
  }

  // Legal pages
  if (path === '/privacy' || path === '/privacy/') {
    return wrapRoute(<PrivacyPage />);
  }

  if (path === '/terms' || path === '/terms/') {
    return wrapRoute(<TermsPage />);
  }

  if (path === '/refund-policy' || path === '/refund-policy/') {
    return wrapRoute(<RefundPolicyPage />);
  }

  if (path === '/cookie-policy' || path === '/cookie-policy/') {
    return wrapRoute(<CookiePolicyPage />);
  }

  if (path === '/disclaimer' || path === '/disclaimer/') {
    return wrapRoute(<DisclaimerPage />);
  }

  if (path === '/copyright' || path === '/copyright/') {
    return wrapRoute(<CopyrightPage />);
  }

  if (path === '/acceptable-use' || path === '/acceptable-use/') {
    return wrapRoute(<AcceptableUsePage />);
  }

  if (path === '/legal-contact' || path === '/legal-contact/') {
    return wrapRoute(<LegalContactPage />);
  }

  // Auth pages
  if (path === '/login') {
    return wrapRoute(<LoginPage />);
  }

  if (path === '/signup') {
    return wrapRoute(<SignupPage />);
  }

  // Authenticated App shell & sub-views
  if (path.startsWith('/app')) {
    if (authLoading || (!user && !isUnreachable && subLoading)) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[13px] text-[var(--text-muted)]">Verifying DealGuard session...</p>
          </div>
        </div>
      );
    }

    if (!user && isUnreachable) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] p-4 sm:p-7">
          <div
            role="status"
            aria-live="polite"
            className="max-w-3xl mx-auto p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-[13px] font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Having trouble connecting. Retrying...</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={retryConnection}
                className="dg-btn dg-btn-secondary dg-btn-sm"
              >
                Retry
              </button>
              <Link
                to="/login"
                className="text-[13px] font-medium underline underline-offset-4 hover:opacity-80"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      );
    }

    if (!user) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[13px] text-[var(--text-muted)]">Redirecting to login...</p>
          </div>
        </div>
      );
    }

    // Settings page remains accessible so users can view profile or manage billing
    const isSettingsPage = path === '/app/settings' || path === '/app/settings/';

    // During cold bootstrap only, if no cached subscription entitlement is present, wait before gating
    if (subLoading && !isSettingsPage && !isPremium) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[13px] text-[var(--text-muted)]">Verifying DealGuard subscription status...</p>
          </div>
        </div>
      );
    }

    // SUBSCRIPTION GATE:
    // If user has no active trial or subscription, redirect immediately to /activate
    if (!isPremium && !isSettingsPage) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[13px] text-[var(--text-muted)]">Redirecting to subscription activation...</p>
          </div>
        </div>
      );
    }

    // Determine sub-view
    let AppContent: React.ReactNode;
    if (path === '/app' || path === '/app/') {
      AppContent = <OverviewView />;
    } else if (path === '/app/deals' || path === '/app/deals/') {
      AppContent = <DealsView />;
    } else if (path === '/app/content-analyzer' || path === '/app/content-analyzer/') {
      AppContent = <ContentAnalyzerView />;
    } else if (path === '/app/terms-checker' || path === '/app/terms-checker/') {
      AppContent = <TermsCheckerView />;
    } else if (path.startsWith('/app/deals/')) {
      const dealId = path.replace('/app/deals/', '').split('/')[0];
      AppContent = <DealDetailView dealId={dealId} />;
    } else if (path === '/app/payments' || path === '/app/payments/') {
      AppContent = <PaymentsView />;
    } else if (path === '/app/usage-rights' || path === '/app/usage-rights/') {
      AppContent = <UsageRightsView />;
    } else if (path === '/app/follow-ups' || path === '/app/follow-ups/') {
      AppContent = <FollowUpsView />;
    } else if (path === '/app/settings' || path === '/app/settings/') {
      AppContent = <SettingsView />;
    } else {
      AppContent = <NotFoundPage inAppShell />;
    }

    return (
      <ErrorBoundary scope="route" onGoHome={() => navigate('/app')}>
        <Suspense fallback={<RouteFallback />}>
          <AppLayout>
            <ErrorBoundary key={path} scope="route" onGoHome={() => navigate('/app')}>
              <Suspense fallback={<RouteFallback fullScreen={false} />}>
                {AppContent}
              </Suspense>
            </ErrorBoundary>
          </AppLayout>
        </Suspense>
      </ErrorBoundary>
    );
  }

  // Exact preserved landing page for `/` (and hash anchors)
  if (path === '/' || path.startsWith('/#')) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] relative">
        {/* Navbar */}
        <Navbar onOpenStartFree={handleLandingCTA} />

        {/* Main Page Flow */}
        <main>
          <Hero onOpenStartFree={handleLandingCTA} />

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <ProblemSection />
          </div>

          <div id="features" className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <PaymentDashboard onActionClick={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <UsageDashboard onActionClick={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <FollowUpDashboard onActionClick={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <ContractTermsSection onActionClick={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <HowItWorks />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <ProductPreview onAddDealClick={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <DifferentiatorSection />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <Pricing onStartFree={handleLandingCTA} />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <FAQ />
          </div>

          <div className="scroll-reveal opacity-0 translate-y-6 transition-all duration-700 ease-out">
            <CTA onStartFree={handleLandingCTA} />
          </div>
        </main>

        {/* Footer */}
        <Footer />

        {/* Interactive Quick Sign-up / Trial Modal */}
        <StartFreeModal isOpen={isModalOpen} onClose={handleCloseModal} />
      </div>
    );
  }

  return <NotFoundPage />;
}
