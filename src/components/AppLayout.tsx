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
  Sparkles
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
  const { user, profile, signOut, isConfigured } = useAuth();
  const { metrics } = useDeals();
  const { subscription, trialDaysRemaining } = useSubscription();
  const { path, navigate } = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Close mobile drawer whenever route path changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [path]);

  // Unified route-change / navigation handler for all mobile navigation actions
  const handleMobileNav = (href: string) => {
    setMobileMenuOpen(false);
    navigate(href);
  };

  const navItems = [
    { label: 'Overview', href: '/app', icon: LayoutDashboard },
    { label: 'Deals', href: '/app/deals', icon: Briefcase, count: metrics.activeDealsCount },
    { label: 'Content Analyzer', href: '/app/content-analyzer', icon: Sparkles },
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

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Creator';

  return (
    <div className="min-h-screen bg-[#090a0d] text-[#e4e4e7] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[#0d0f14] border-r border-white/[0.07] p-5 shrink-0 select-none">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 pb-6 border-b border-white/[0.06]">
          <Link to="/" className="flex items-center gap-2.5 group text-zinc-100">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-zinc-800 border border-white/[0.1] text-zinc-200 group-hover:border-zinc-500 transition-colors">
              <ShieldCheck className="w-4 h-4" strokeWidth={2.2} />
            </div>
            <div>
              <span className="font-semibold text-[15px] tracking-tight text-zinc-100 block leading-none">
                DealGuard
              </span>
              <span className="text-[10px] font-mono text-zinc-500 mt-1 block">Creator Suite</span>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        {/* Quick Add Deal CTA */}
        <div className="my-5">
          <button
            id="sidebar-add-deal-btn"
            onClick={() => setIsAddModalOpen(true)}
            className="w-full py-2 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Deal</span>
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1">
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
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-800/90 text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-zinc-100' : 'text-zinc-400'}`} />
                  <span>{item.label}</span>
                </div>

                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      item.urgent
                        ? 'bg-rose-500/20 text-rose-300 font-semibold'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Supabase Connection status indicator */}
        {!isConfigured && (
          <div className="mb-4 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
            <div className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Sandbox mode</span>
            </div>
            <p className="text-[10px] text-zinc-400 mt-1">
              Add Supabase keys to save permanently to Cloud Postgres.
            </p>
          </div>
        )}

        {/* Subscription status banner in sidebar */}
        <div className="mb-3">
          <Link
            to="/app/settings"
            className="w-full flex items-center justify-between p-2 rounded-lg bg-zinc-900/60 hover:bg-zinc-900 border border-white/[0.06] hover:border-white/[0.1] transition-all group"
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  subscription?.status === 'TRIALING'
                    ? 'bg-amber-400 animate-pulse'
                    : subscription?.status === 'ACTIVE'
                    ? 'bg-emerald-400'
                    : 'bg-zinc-400'
                }`}
              />
              <span className="text-[11px] font-medium text-zinc-300 group-hover:text-white">
                {subscription?.status === 'TRIALING'
                  ? `Trial: ${trialDaysRemaining !== null ? `${trialDaysRemaining}d left` : '7d'}`
                  : subscription?.status === 'ACTIVE'
                  ? 'DealGuard Pro'
                  : 'DealGuard'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400 group-hover:text-zinc-200">
              {subscription?.status === 'TRIALING' ? 'Upgrade →' : 'Manage →'}
            </span>
          </Link>
        </div>

        {/* User Account / Footer */}
        <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between">
          <Link
            to="/app/settings"
            className="flex items-center gap-2.5 overflow-hidden group text-left"
          >
            <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/[0.1] flex items-center justify-center text-zinc-300 group-hover:border-zinc-500 transition-colors">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
            <div className="overflow-hidden">
              <span className="text-xs font-medium text-zinc-200 block truncate group-hover:text-white">
                {displayName}
              </span>
              <span className="text-[10px] font-mono text-zinc-500 block truncate">
                {user?.email || 'Active Account'}
              </span>
            </div>
          </Link>

          <button
            id="sidebar-logout-btn"
            onClick={handleLogout}
            title="Log out"
            className="p-1.5 rounded text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Header Bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-[#0d0f14] border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => handleMobileNav('/')}
          className="flex items-center gap-2 text-left"
        >
          <ShieldCheck className="w-4 h-4 text-zinc-200" />
          <span className="font-semibold text-sm text-zinc-100">DealGuard</span>
        </button>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setIsAddModalOpen(true);
            }}
            className="p-1.5 rounded-md bg-zinc-100 text-zinc-950 text-xs font-medium flex items-center gap-1 active:scale-95 transition-transform"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Deal</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close mobile menu' : 'Open mobile menu'}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 focus:outline-none"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-[53px] z-40 bg-[#090a0d] border-b border-white/[0.1] p-4 flex flex-col justify-between animate-in fade-in duration-150">
          <nav className="space-y-1">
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
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleMobileNav('/app/settings')}
              className="text-left group cursor-pointer"
            >
              <span className="text-xs font-medium text-zinc-200 block group-hover:text-white transition-colors">
                {displayName}
              </span>
              <span className="text-[11px] font-mono text-zinc-500 block truncate max-w-[200px]">
                {user?.email}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setMobileMenuOpen(false);
                await handleLogout();
              }}
              className="px-3 py-1.5 rounded text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/20 active:scale-95 transition-transform"
            >
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto min-h-screen bg-[#090a0d] p-4 sm:p-7 md:p-9 max-w-6xl">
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
