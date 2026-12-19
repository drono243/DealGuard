import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  LayoutDashboard,
  Briefcase,
  CreditCard,
  Clock,
  Settings,
  LogOut,
  Plus,
  Menu,
  X,
  User as UserIcon,
  Shield,
  AlertTriangle,
  FileCheck,
  FileSearch,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useDeals } from '../contexts/DealsContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useRouter, Link } from '../contexts/RouterContext';
import { AddDealModal } from './AddDealModal';
import { ThemeToggle } from './ThemeToggle';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { user, profile, signOut, isConfigured, isUnreachable, retryConnection } = useAuth();
  const { metrics } = useDeals();
  const { subscription, trialDaysRemaining } = useSubscription();
  const { path, navigate } = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Close mobile drawer whenever route path changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [path]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Unified route-change / navigation handler for all mobile navigation actions
  const handleMobileNav = (href: string) => {
    setMobileMenuOpen(false);
    navigate(href);
  };

  const navItems = [
    { label: 'Overview', href: '/app', icon: LayoutDashboard },
    { label: 'Deals', href: '/app/deals', icon: Briefcase, count: metrics.activeDealsCount },
    { label: 'Content Analyzer', href: '/app/content-analyzer', icon: FileSearch },
    { label: 'Terms Checker', href: '/app/terms-checker', icon: FileCheck },
    { label: 'Payments', href: '/app/payments', icon: CreditCard, count: metrics.overdueCount, urgent: metrics.overdueCount > 0 },
    { label: 'Usage Rights', href: '/app/usage-rights', icon: Shield, count: metrics.usageExpiringCount },
    { label: 'Follow-ups', href: '/app/follow-ups', icon: Clock, count: metrics.followUpsCount, urgent: metrics.followUpsCount > 0 },
    { label: 'Settings', href: '/app/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Creator';

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[var(--bg-surface)] border-r border-[var(--border)] p-5 shrink-0 select-none">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 pb-5 border-b border-[var(--border)]">
          <Link to="/" className="flex items-center gap-2.5 group text-[var(--text-primary)]">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
              <ShieldCheck className="w-4 h-4" strokeWidth={2} />
            </div>
            <div>
              <span className="font-semibold text-[15px] tracking-[-0.015em] text-[var(--text-primary)] block leading-none">
                DealGuard
              </span>
              <span className="text-[12px] text-[var(--text-muted)] mt-1 block">
                Creator workspace
              </span>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        {/* Quick Add Deal CTA */}
        <div className="my-5">
          <button
            id="sidebar-add-deal-btn"
            onClick={() => setIsAddModalOpen(true)}
            className="dg-btn dg-btn-primary w-full"
          >
            <Plus className="w-4 h-4" />
            <span>Add deal</span>
          </button>
        </div>

        {/* Navigation Items */}
        <nav aria-label="Workspace navigation" className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/app'
                ? path === '/app'
                : path.startsWith(item.href);

            return (
              <Link
                key={item.label}
                to={item.href}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>

                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`dg-badge tabular-nums ${
                      item.urgent ? 'dg-badge-danger' : 'dg-badge-neutral'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sandbox mode notice */}
        {!isConfigured && (
          <div className="mb-4 p-3 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[12px] text-[var(--warning-text)]">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Sandbox mode</span>
            </div>
            <p className="mt-1 opacity-90 leading-relaxed">
              Add Supabase keys to save permanently to Cloud Postgres.
            </p>
          </div>
        )}

        {/* Subscription status banner in sidebar */}
        <div className="mb-3">
          <Link
            to="/app/settings"
            className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-surface-raised)] hover:bg-[var(--bg-page)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors group"
          >
            <div className="flex items-center gap-2 min-w-0">
              {subscription?.status === 'TRIALING' ? (
                <Clock className="w-3.5 h-3.5 text-[var(--warning-text)] shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--success-text)] shrink-0" />
              )}
              <span className="text-[12px] font-medium text-[var(--text-primary)] truncate tabular-nums">
                {subscription?.status === 'TRIALING'
                  ? `Trial: ${trialDaysRemaining !== null ? `${trialDaysRemaining}d left` : '7d'}`
                  : subscription?.status === 'ACTIVE'
                  ? 'DealGuard Pro'
                  : 'DealGuard'}
              </span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[var(--accent)] shrink-0">
              <span>{subscription?.status === 'TRIALING' ? 'Upgrade' : 'Manage'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        {/* User Account / Footer */}
        <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between gap-2">
          <Link
            to="/app/settings"
            className="flex items-center gap-2.5 overflow-hidden group text-left"
          >
            <div className="w-8 h-8 rounded-full bg-[var(--bg-surface-raised)] border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] group-hover:border-[var(--border-strong)] transition-colors shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <span className="text-[13px] font-medium text-[var(--text-primary)] block truncate">
                {displayName}
              </span>
              <span className="text-[12px] text-[var(--text-muted)] block truncate">
                {user?.email || 'Active account'}
              </span>
            </div>
          </Link>

          <button
            id="sidebar-logout-btn"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Header Bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border)]">
        <button
          type="button"
          onClick={() => handleMobileNav('/')}
          className="flex items-center gap-2 text-left min-h-[44px]"
        >
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="font-semibold text-[15px] text-[var(--text-primary)]">DealGuard</span>
        </button>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setIsAddModalOpen(true);
            }}
            className="dg-btn dg-btn-primary dg-btn-sm min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            <span>Add deal</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close mobile menu' : 'Open mobile menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="w-11 h-11 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-[69px] z-40 bg-[var(--bg-surface)] border-t border-[var(--border)] p-4 flex flex-col justify-between overflow-y-auto">
          <nav aria-label="Mobile workspace navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/app'
                  ? path === '/app'
                  : path.startsWith(item.href);

              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleMobileNav(item.href)}
                  className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`dg-badge tabular-nums ${
                        item.urgent ? 'dg-badge-danger' : 'dg-badge-neutral'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 mt-4 border-t border-[var(--border)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleMobileNav('/app/settings')}
              className="text-left group cursor-pointer min-h-[44px]"
            >
              <span className="text-[13px] font-medium text-[var(--text-primary)] block">
                {displayName}
              </span>
              <span className="text-[12px] text-[var(--text-muted)] block truncate max-w-[200px]">
                {user?.email}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setMobileMenuOpen(false);
                await handleLogout();
              }}
              className="dg-btn dg-btn-sm bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)] min-h-[40px]"
            >
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto min-h-screen bg-[var(--bg-page)] p-4 sm:p-7 md:p-9 max-w-6xl">
        {isUnreachable && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-[13px] font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Having trouble connecting. Retrying...</span>
            </div>
            <button
              type="button"
              onClick={retryConnection}
              className="dg-btn dg-btn-secondary dg-btn-sm"
            >
              Retry
            </button>
          </div>
        )}
        {children}
      </main>

      {/* Global Add Deal Modal */}
      <AddDealModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
};
