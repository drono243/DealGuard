import React, { useState } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  CreditCard,
  ShieldCheck,
  Settings,
  Search,
  Plus,
  Clock,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { PREVIEW_TABLE_DEALS } from '../data/mockData';

interface ProductPreviewProps {
  onAddDealClick: () => void;
}

export const ProductPreview: React.FC<ProductPreviewProps> = ({ onAddDealClick }) => {
  const [activeNav, setActiveNav] = useState('Overview');
  const [selectedRow, setSelectedRow] = useState<string | null>('NovaSkin');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredDeals = PREVIEW_TABLE_DEALS.filter((d) =>
    d.brand.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <section
      id="product-preview"
      className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-page)] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
          <span className="text-[13px] font-medium text-[var(--accent)]">
            Workspace interface
          </span>
          <h2 className="mt-2.5 text-[clamp(1.75rem,3vw,2.25rem)] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-[1.2]">
            Designed for clarity, not complexity.
          </h2>
          <p className="mt-3 text-[15px] text-[var(--text-secondary)]">
            A calm, high-clarity workspace giving you an instant summary of every active contract, invoice status, and license expiration.
          </p>
        </div>

        {/* Full SaaS Dashboard Preview Container */}
        <div className="dg-card overflow-hidden">
          {/* Top App Header Bar */}
          <div className="px-4 py-3 bg-[var(--bg-surface-raised)] border-b border-[var(--border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
              <span>DealGuard Vault</span>
            </div>

            <span className="dg-badge dg-badge-neutral">
              Creator workspace
            </span>
          </div>

          {/* Main App Layout: Sidebar + Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
            {/* Sidebar */}
            <aside className="lg:col-span-3 bg-[var(--bg-surface-raised)]/50 p-4 border-b lg:border-b-0 lg:border-r border-[var(--border)] flex flex-row lg:flex-col justify-between overflow-x-auto lg:overflow-x-visible">
              <div className="space-y-5 w-full">
                {/* Brand inside sidebar */}
                <div className="hidden lg:flex items-center gap-2.5 px-2 py-1">
                  <div className="w-6 h-6 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] text-[11px] font-semibold">
                    DG
                  </div>
                  <span className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
                    DealGuard Vault
                  </span>
                </div>

                {/* Sidebar Navigation */}
                <nav className="flex lg:flex-col gap-1 w-full text-[13px] font-medium">
                  {[
                    { name: 'Overview', icon: LayoutDashboard },
                    { name: 'Follow-ups', icon: Clock },
                    { name: 'Deals', icon: Briefcase },
                    { name: 'Payments', icon: CreditCard },
                    { name: 'Usage Rights', icon: ShieldCheck },
                    { name: 'Settings', icon: Settings },
                  ].map((item) => {
                    const Icon = item.icon;
                    const isActive = activeNav === item.name;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setActiveNav(item.name)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.name}</span>
                        {item.name === 'Follow-ups' && (
                          <span className="ml-auto dg-badge dg-badge-accent tabular-nums">
                            4
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Sidebar bottom profile */}
              <div className="hidden lg:flex items-center gap-2.5 pt-4 border-t border-[var(--border)] px-2">
                <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[12px] font-semibold text-[var(--accent)]">
                  CR
                </div>
                <div className="truncate">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    Creator Pro
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    ₹399/mo active
                  </div>
                </div>
              </div>
            </aside>

            {/* Main Dashboard Area */}
            <main className="lg:col-span-9 p-5 sm:p-7 bg-[var(--bg-surface)] flex flex-col justify-between">
              <div>
                {/* Greeting & Top action */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-[var(--border)]">
                  <div>
                    <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                      Good morning, creator.
                    </h3>
                    <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                      You have 2 follow-up drafts ready to review today.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onAddDealClick}
                      className="dg-btn dg-btn-primary dg-btn-sm"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New deal</span>
                    </button>
                  </div>
                </div>

                {/* Today Action Summary */}
                <div className="mb-6 p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="dg-badge dg-badge-neutral">
                      Today
                    </span>
                    <span className="text-[13px] text-[var(--text-primary)] font-medium">
                      Pending operational actions:
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium tabular-nums">
                    <span className="dg-badge dg-badge-danger">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>2 overdue payments</span>
                    </span>
                    <span className="dg-badge dg-badge-warning">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>3 usage rights expiring</span>
                    </span>
                    <span className="dg-badge dg-badge-accent">
                      <Clock className="w-3.5 h-3.5" />
                      <span>4 brand follow-ups</span>
                    </span>
                  </div>
                </div>

                {/* Four Primary Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-7">
                  <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)]">
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">
                      Outstanding
                    </span>
                    <span className="text-[22px] font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
                      ₹28,400
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)] mt-1 block">
                      Across 3 brands
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)]">
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">
                      Overdue
                    </span>
                    <span className="text-[22px] font-semibold text-[var(--warning-text)] tabular-nums mt-1 block">
                      2
                    </span>
                    <span className="text-[12px] text-[var(--warning-text)] mt-1 block">
                      Follow-up required
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)]">
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">
                      Usage expiring
                    </span>
                    <span className="text-[22px] font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
                      3
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)] mt-1 block">
                      Within next 30 days
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)]">
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">
                      Active deals
                    </span>
                    <span className="text-[22px] font-semibold text-[var(--text-primary)] tabular-nums mt-1 block">
                      7
                    </span>
                    <span className="text-[12px] text-[var(--text-muted)] mt-1 block">
                      Total contract pipeline
                    </span>
                  </div>
                </div>

                {/* Table Control & Search */}
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="relative w-full max-w-xs">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Filter deals..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="dg-input pl-9 h-9 text-[13px]"
                    />
                  </div>

                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums shrink-0 hidden sm:inline-block">
                    Showing {filteredDeals.length} deals
                  </span>
                </div>

                {/* Responsive Deals Table */}
                <div className="hidden sm:block overflow-x-auto rounded-xl border border-[var(--border)]">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[var(--bg-surface-raised)] border-b border-[var(--border)] text-[var(--text-muted)] text-[12px]">
                        <th className="py-3 px-4 font-medium">Brand</th>
                        <th className="py-3 px-4 font-medium">Deal</th>
                        <th className="py-3 px-4 font-medium text-right">Payment</th>
                        <th className="py-3 px-4 font-medium">Usage</th>
                        <th className="py-3 px-4 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {filteredDeals.map((deal) => {
                        const isSelected = selectedRow === deal.brand;
                        return (
                          <tr
                            key={deal.brand}
                            onClick={() => setSelectedRow(deal.brand)}
                            className={`cursor-pointer transition-colors h-14 ${
                              isSelected
                                ? 'bg-[var(--accent-soft)]/50'
                                : 'hover:bg-[var(--bg-surface-raised)]/60'
                            }`}
                          >
                            <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                              {deal.brand}
                            </td>
                            <td className="py-3 px-4 text-[var(--text-secondary)]">
                              {deal.deal}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[var(--text-primary)] tabular-nums">
                              {deal.payment}
                            </td>
                            <td className="py-3 px-4 text-[var(--text-muted)] tabular-nums">
                              {deal.usage}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`dg-badge ${
                                  deal.statusVariant === 'danger'
                                    ? 'dg-badge-warning'
                                    : deal.statusVariant === 'warning'
                                    ? 'dg-badge-neutral'
                                    : 'dg-badge-success'
                                }`}
                              >
                                {deal.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="sm:hidden space-y-2.5">
                  {filteredDeals.map((deal) => (
                    <div
                      key={deal.brand}
                      className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border)] text-[13px]"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-[var(--text-primary)]">{deal.brand}</span>
                        <span
                          className={`dg-badge ${
                            deal.statusVariant === 'danger'
                              ? 'dg-badge-warning'
                              : deal.statusVariant === 'warning'
                              ? 'dg-badge-neutral'
                              : 'dg-badge-success'
                          }`}
                        >
                          {deal.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[var(--text-secondary)] text-[13px]">
                        <span>{deal.deal}</span>
                        <span className="text-[var(--text-primary)] font-semibold tabular-nums">
                          {deal.payment}
                        </span>
                      </div>
                      <div className="mt-1 text-[12px] text-[var(--text-muted)] tabular-nums">
                        Usage remaining: {deal.usage}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom bar */}
              <div className="mt-6 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
                <span>Synced to your private creator workspace</span>
                <span>Row-level isolation · HTTPS encrypted</span>
              </div>
            </main>
          </div>
        </div>
      </div>
    </section>
  );
};
