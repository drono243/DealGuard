import React, { useState } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  CreditCard,
  ShieldCheck,
  Settings,
  Search,
  Filter,
  Plus,
  AlertCircle,
  Clock,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Sparkles,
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
      className="py-16 sm:py-20 border-t border-white/[0.06] bg-[#08090c] relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
            Interface
          </span>
          <h2 className="mt-3 text-[clamp(1.8rem,3vw,2.5rem)] font-semibold tracking-tight text-white leading-tight">
            Designed for clarity, not complexity.
          </h2>
          <p className="mt-3 text-sm text-zinc-400">
            A high-density workspace giving you an instant summary of every active contract, invoice status, and license expiration.
          </p>
        </div>

        {/* Realistic Full SaaS Dashboard Container */}
        <div className="rounded-xl bg-[#0c0e14] border border-white/[0.09] shadow-2xl shadow-black/80 overflow-hidden">
          {/* Top Browser Window Header */}
          <div className="px-4 py-3 bg-[#090b10] border-b border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-800" />
              <span className="ml-3 text-[11px] font-mono text-zinc-400 hidden sm:inline-block">
                app.dealguard.com/dashboard
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono text-zinc-400 px-2 py-0.5 rounded bg-zinc-900 border border-white/[0.05]">
                Creator Workspace
              </span>
            </div>
          </div>

          {/* Main App Layout: Sidebar + Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
            {/* Sidebar */}
            <aside className="lg:col-span-3 bg-[#0a0c12] p-4 border-b lg:border-b-0 lg:border-r border-white/[0.06] flex flex-row lg:flex-col justify-between overflow-x-auto lg:overflow-x-visible">
              <div className="space-y-6 w-full">
                {/* Brand inside sidebar */}
                <div className="hidden lg:flex items-center gap-2 px-2 py-1">
                  <div className="w-5 h-5 rounded bg-zinc-800 flex items-center justify-center text-zinc-300 font-mono text-xs">
                    DG
                  </div>
                  <span className="text-xs font-semibold tracking-tight text-zinc-200">
                    DealGuard Vault
                  </span>
                </div>

                {/* Sidebar Navigation */}
                <nav className="flex lg:flex-col gap-1 w-full text-xs font-medium">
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
                        onClick={() => setActiveNav(item.name)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-zinc-800 text-white font-medium shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.name}</span>
                        {item.name === 'Follow-ups' && (
                          <span className="ml-auto text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-500/20 text-blue-300">
                            4
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Sidebar bottom profile */}
              <div className="hidden lg:flex items-center gap-2.5 pt-4 border-t border-white/[0.06] px-2">
                <div className="w-7 h-7 rounded-full bg-zinc-800 border border-white/[0.08] flex items-center justify-center text-xs font-medium text-zinc-300">
                  CR
                </div>
                <div className="truncate">
                  <div className="text-xs font-medium text-zinc-200 truncate">Creator Pro</div>
                  <div className="text-[10px] text-zinc-400 font-mono">₹399/mo Active</div>
                </div>
              </div>
            </aside>

            {/* Main Dashboard Area */}
            <main className="lg:col-span-9 p-5 sm:p-7 bg-[#0c0e15] flex flex-col justify-between">
              <div>
                {/* Greeting & Top action */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-white/[0.06]">
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight text-white">
                      Good morning, creator.
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      You have 2 follow-up drafts ready to review today.
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={onAddDealClick}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-medium transition-colors active:scale-95 shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5 text-zinc-900" />
                      <span>New Deal</span>
                    </button>
                  </div>
                </div>

                {/* TODAY action summary requested */}
                <div className="mb-6 p-3 rounded-lg bg-zinc-900/50 border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold px-1.5 py-0.5 rounded bg-zinc-800 border border-white/[0.06]">
                      TODAY
                    </span>
                    <span className="text-xs text-zinc-300 font-medium">Pending operational actions:</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-rose-300">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      2 overdue payments
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-amber-300">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      3 usage rights expiring
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-blue-300 font-medium">
                      <span className="w-2 h-2 rounded-full bg-blue-400" />
                      <strong>4 brand follow-ups</strong>
                    </span>
                  </div>
                </div>

                {/* Four Primary Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-7">
                  <div className="p-4 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
                      Outstanding
                    </span>
                    <span className="text-xl sm:text-2xl font-semibold text-white font-mono mt-1 block">
                      ₹28,400
                    </span>
                    <span className="text-[10px] text-zinc-400 mt-1 block">
                      Across 3 brands
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
                      Overdue
                    </span>
                    <span className="text-xl sm:text-2xl font-semibold text-amber-400 font-mono mt-1 block">
                      2
                    </span>
                    <span className="text-[10px] text-amber-400/80 mt-1 block">
                      Follow-up required
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
                      Usage expiring
                    </span>
                    <span className="text-xl sm:text-2xl font-semibold text-zinc-200 font-mono mt-1 block">
                      3
                    </span>
                    <span className="text-[10px] text-zinc-400 mt-1 block">
                      Within next 30 days
                    </span>
                  </div>

                  <div className="p-4 rounded-lg bg-zinc-900/60 border border-white/[0.05]">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 block">
                      Active deals
                    </span>
                    <span className="text-xl sm:text-2xl font-semibold text-white font-mono mt-1 block">
                      7
                    </span>
                    <span className="text-[10px] text-zinc-400 mt-1 block">
                      Total contract pipeline
                    </span>
                  </div>
                </div>

                {/* Table Control & Search */}
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="relative w-full max-w-xs">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Filter deals..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-md bg-zinc-900/90 border border-white/[0.08] text-xs text-zinc-200 placeholder-zinc-400 focus:outline-none focus:border-zinc-500"
                    />
                  </div>

                  <span className="text-xs text-zinc-400 font-mono shrink-0 hidden sm:inline-block">
                    Showing {filteredDeals.length} deals
                  </span>
                </div>

                {/* Responsive Deals Table (Desktop Table, Mobile Cards) */}
                <div className="hidden sm:block overflow-x-auto rounded-lg border border-white/[0.06]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-zinc-900/80 border-b border-white/[0.06] text-zinc-400 font-mono uppercase text-[10px]">
                        <th className="py-2.5 px-4 font-medium">Brand</th>
                        <th className="py-2.5 px-4 font-medium">Deal</th>
                        <th className="py-2.5 px-4 font-medium">Payment</th>
                        <th className="py-2.5 px-4 font-medium">Usage</th>
                        <th className="py-2.5 px-4 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {filteredDeals.map((deal) => {
                        const isSelected = selectedRow === deal.brand;
                        return (
                          <tr
                            key={deal.brand}
                            onClick={() => setSelectedRow(deal.brand)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-zinc-800/40 text-white'
                                : 'hover:bg-zinc-900/40 text-zinc-300'
                            }`}
                          >
                            <td className="py-3 px-4 font-medium text-white">
                              {deal.brand}
                            </td>
                            <td className="py-3 px-4 text-zinc-400">
                              {deal.deal}
                            </td>
                            <td className="py-3 px-4 font-mono font-medium text-zinc-200">
                              {deal.payment}
                            </td>
                            <td className="py-3 px-4 font-mono text-zinc-400">
                              {deal.usage}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium font-mono ${
                                  deal.statusVariant === 'danger'
                                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                    : deal.statusVariant === 'warning'
                                    ? 'bg-zinc-800 text-zinc-300 border border-white/[0.08]'
                                    : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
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

                {/* Mobile View as Cards */}
                <div className="sm:hidden space-y-2.5">
                  {filteredDeals.map((deal) => (
                    <div
                      key={deal.brand}
                      className="p-3 rounded-lg bg-zinc-900/50 border border-white/[0.06] text-xs"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-white">{deal.brand}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                            deal.statusVariant === 'danger'
                              ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                              : deal.statusVariant === 'warning'
                              ? 'bg-zinc-800 text-zinc-300 border border-white/[0.08]'
                              : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          }`}
                        >
                          {deal.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-400 text-[11px]">
                        <span>{deal.deal}</span>
                        <span className="font-mono text-zinc-200 font-semibold">{deal.payment}</span>
                      </div>
                      <div className="mt-1 text-[10px] text-zinc-400 font-mono">
                        Usage remaining: {deal.usage}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom live indicator */}
              <div className="mt-6 pt-4 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-zinc-400">
                <span>Synced to your private creator workspace</span>
                <span className="font-mono">Row-level isolation · HTTPS encrypted</span>
              </div>
            </main>
          </div>
        </div>
      </div>
    </section>
  );
};
