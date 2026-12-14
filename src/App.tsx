/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useRouter } from './contexts/RouterContext';
import { useAuth, savePostAuthRedirect } from './contexts/AuthContext';
import { useSubscription } from './contexts/SubscriptionContext';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ActivatePage } from './pages/ActivatePage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { RefundPolicyPage } from './pages/RefundPolicyPage';
import { CookiePolicyPage } from './pages/CookiePolicyPage';
import { DisclaimerPage } from './pages/DisclaimerPage';
import { CopyrightPage } from './pages/CopyrightPage';
import { AcceptableUsePage } from './pages/AcceptableUsePage';
import { LegalContactPage } from './pages/LegalContactPage';
import { AppLayout } from './components/AppLayout';
import { OverviewView } from './pages/app/OverviewView';
import { DealsView } from './pages/app/DealsView';
import { DealDetailView } from './pages/app/DealDetailView';
import { PaymentsView } from './pages/app/PaymentsView';
import { UsageRightsView } from './pages/app/UsageRightsView';
import { FollowUpsView } from './pages/app/FollowUpsView';
import { SettingsView } from './pages/app/SettingsView';
import { TermsCheckerView } from './pages/app/TermsCheckerView';
import { ContentAnalyzerView } from './pages/app/ContentAnalyzerView';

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

export default function App() {
  const { path, navigate } = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { subscription, isPremium, loading: subLoading } = useSubscription();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenModal = () => {
    setIsModalOpen(true);
  };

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
      savePostAuthRedirect(path);
      navigate('/login');
      return;
    }

    const isSettingsPage = path === '/app/settings' || path === '/app/settings/';
    if (!subLoading && !isPremium && !isSettingsPage) {
      savePostAuthRedirect(path);
      navigate('/activate');
    }
  }, [path, user, authLoading, subLoading, isPremium, navigate]);

  // Dedicated Subscription Activation Page
  if (path === '/activate') {
    return <ActivatePage />;
  }

  // Legal pages
  if (path === '/privacy' || path === '/privacy/') {
    return <PrivacyPage />;
  }

  if (path === '/terms' || path === '/terms/') {
    return <TermsPage />;
  }

  if (path === '/refund-policy' || path === '/refund-policy/') {
    return <RefundPolicyPage />;
  }

  if (path === '/cookie-policy' || path === '/cookie-policy/') {
    return <CookiePolicyPage />;
  }

  if (path === '/disclaimer' || path === '/disclaimer/') {
    return <DisclaimerPage />;
  }

  if (path === '/copyright' || path === '/copyright/') {
    return <CopyrightPage />;
  }

  if (path === '/acceptable-use' || path === '/acceptable-use/') {
    return <AcceptableUsePage />;
  }

  if (path === '/legal-contact' || path === '/legal-contact/') {
    return <LegalContactPage />;
  }

  // Auth pages
  if (path === '/login') {
    return <LoginPage />;
  }

  if (path === '/signup') {
    return <SignupPage />;
  }

  // Authenticated App shell & sub-views
  if (path.startsWith('/app')) {
    if (authLoading || (!user && subLoading)) {
      return (
        <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-[13px] text-[var(--text-muted)]">Verifying DealGuard session...</p>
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
      AppContent = <OverviewView />;
    }

    return <AppLayout>{AppContent}</AppLayout>;
  }

  // Exact preserved landing page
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


