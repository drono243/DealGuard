import React, { useState } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Trash2,
  Edit2,
  ExternalLink,
  ChevronRight,
  Filter,
  Calendar,
  Clock,
  Shield,
  CreditCard,
  AlertCircle
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal, DealStatus } from '../../types';
import { AddDealModal } from '../../components/AddDealModal';

export const DealsView: React.FC = () => {
  const { deals, loading, deleteDeal } = useDeals();
  const { navigate } = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DealStatus>('all');
  const [selectedDealForEdit, setSelectedDealForEdit] = useState<DbDeal | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];

  const formatCurrency = (amount: number, currency: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getUsageStatus = (deal: DbDeal) => {
    if (!deal.usage_end_date || deal.usage_type === 'none') {
      return { text: 'No license', variant: 'neutral' as const };
    }
    const diffTime = new Date(deal.usage_end_date).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { text: `Expired (${Math.abs(diffDays)}d ago)`, variant: 'danger' as const };
    }
    if (diffDays <= 7) {
      return { text: `Expires in ${diffDays} day${diffDays === 1 ? '' : 's'}`, variant: 'danger' as const };
    }
    if (diffDays <= 30) {
      return { text: `Expires in ${diffDays} days`, variant: 'warning' as const };
    }
    return { text: `${diffDays} days remaining`, variant: 'success' as const };
  };

  const getFollowUpStatus = (deal: DbDeal) => {
    if (!deal.follow_up_date) {
      return { text: 'None', variant: 'neutral' as const };
    }
    if (deal.follow_up_date === todayStr) {
      return { text: 'Today', variant: 'warning' as const };
    }
    if (deal.follow_up_date < todayStr) {
      return { text: 'Overdue', variant: 'danger' as const };
    }
    return { text: deal.follow_up_date, variant: 'neutral' as const };
  };

  const filteredDeals = deals.filter((deal) => {
    const matchesSearch =
      deal.brand_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (deal.deliverables && deal.deliverables.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || deal.deal_status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleDelete = async (id: string, brand: string) => {
    if (window.confirm(`Are you sure you want to delete the deal with ${brand}?`)) {
      setDeletingId(id);
      await deleteDeal(id);
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Brand Deals
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Manage your sponsorships, rates, usage terms, and milestone dates.
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedDealForEdit(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs sm:text-sm transition-all shadow-sm active:scale-[0.98] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Deal</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search deals by brand..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-medium">
          {(['all', 'active', 'completed', 'cancelled'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                statusFilter === status
                  ? 'bg-zinc-800 text-white font-semibold border border-white/[0.1]'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Deals List */}
      {loading ? (
        <div className="p-12 text-center rounded-xl bg-[#0d0f14] border border-white/[0.06]">
          <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-zinc-400 font-mono mt-3">Loading deals...</p>
        </div>
      ) : filteredDeals.length === 0 ? (
        <div className="p-10 sm:p-14 text-center rounded-2xl bg-[#0d0f14] border border-white/[0.08] space-y-4">
          <div className="w-12 h-12 rounded-full bg-zinc-800/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 mx-auto">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-white">
              {searchQuery ? 'No matching deals found' : 'Your deal tracker is empty.'}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-sm mx-auto">
              {searchQuery
                ? 'Try a different search keyword or clear filters.'
                : 'Add your first brand deal and we will start tracking the dates for you.'}
            </p>
          </div>
          {!searchQuery && (
            <div>
              <button
                onClick={() => {
                  setSelectedDealForEdit(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add your first deal →</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-[#0d0f14] border border-white/[0.08] overflow-hidden shadow-xl">
          <div className="divide-y divide-white/[0.06]">
            {filteredDeals.map((deal) => {
              const usage = getUsageStatus(deal);
              const followUp = getFollowUpStatus(deal);

              return (
                <div
                  key={deal.id}
                  className="p-4 sm:p-5 hover:bg-zinc-900/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  {/* Brand and deliverables */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-3">
                      <span
                        onClick={() => navigate(`/app/deals/${deal.id}`)}
                        className="text-base font-semibold text-zinc-100 hover:text-white cursor-pointer"
                      >
                        {deal.brand_name}
                      </span>
                      <span className="font-mono text-sm font-semibold text-zinc-200">
                        {formatCurrency(deal.deal_amount, deal.currency)}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded capitalize ${
                          deal.deal_status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                            : deal.deal_status === 'completed'
                            ? 'bg-zinc-800 text-zinc-400'
                            : 'bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {deal.deal_status}
                      </span>
                    </div>

                    {deal.deliverables && (
                      <p className="text-xs text-zinc-400">{deal.deliverables}</p>
                    )}

                    {/* Metadata tags */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Payment:</span>
                        <strong
                          className={`font-medium capitalize ${
                            deal.payment_status === 'paid'
                              ? 'text-emerald-400'
                              : deal.payment_status === 'overdue'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {deal.payment_status}
                          {deal.payment_due_date ? ` (${deal.payment_due_date})` : ''}
                        </strong>
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Usage:</span>
                        <strong
                          className={`font-medium ${
                            usage.variant === 'danger'
                              ? 'text-rose-400'
                              : usage.variant === 'warning'
                              ? 'text-amber-400'
                              : 'text-zinc-300'
                          }`}
                        >
                          {usage.text}
                        </strong>
                      </span>

                      {deal.follow_up_date && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-zinc-500" />
                          <span>Follow-up:</span>
                          <strong
                            className={`font-medium ${
                              followUp.variant === 'danger'
                                ? 'text-rose-400'
                                : followUp.variant === 'warning'
                                ? 'text-blue-400'
                                : 'text-zinc-300'
                            }`}
                          >
                            {followUp.text}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions: View, Edit, Delete */}
                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <button
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-colors"
                    >
                      View
                    </button>

                    <button
                      onClick={() => {
                        setSelectedDealForEdit(deal);
                        setIsModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                      title="Edit deal"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleDelete(deal.id, deal.brand_name)}
                      disabled={deletingId === deal.id}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 transition-colors disabled:opacity-50"
                      title="Delete deal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit / Add Modal */}
      <AddDealModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedDealForEdit(null);
        }}
        dealToEdit={selectedDealForEdit}
      />
    </div>
  );
};
