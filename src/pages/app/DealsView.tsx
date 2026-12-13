import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Plus,
  Search,
  Trash2,
  Edit2,
  Clock,
  Shield,
  CreditCard,
  Download,
  Bell,
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { DbDeal, ExtractedDealPrefill, WorkflowStage } from '../../types';
import { AddDealModal } from '../../components/AddDealModal';
import {
  computeEffectiveDealStage,
  exportDealsAsCsv,
  REMINDER_DELIVERY_LABELS,
  triggerFileDownload,
} from '../../lib/dealLifecycle';

type StageFilter = 'all' | WorkflowStage;

const FILTER_OPTIONS: { id: StageFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'active', label: 'Active' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'invoice_sent', label: 'Invoice Sent' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
  { id: 'rights_expiring', label: 'Rights Expiring' },
  { id: 'renewed', label: 'Renewed' },
  { id: 'closed', label: 'Closed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export const DealsView: React.FC = () => {
  const { deals, loading, deleteDeal } = useDeals();
  const { navigate } = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [selectedDealForEdit, setSelectedDealForEdit] = useState<DbDeal | null>(null);
  const [prefillForModal, setPrefillForModal] = useState<ExtractedDealPrefill | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];

  // Auto-open AddDealModal prefilled when navigating from Contract & Terms Checker
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('dealguard_deal_prefill');
      if (raw) {
        const parsed = JSON.parse(raw) as ExtractedDealPrefill;
        sessionStorage.removeItem('dealguard_deal_prefill');
        setSelectedDealForEdit(null);
        setPrefillForModal(parsed);
        setIsModalOpen(true);
      }
    } catch {
      sessionStorage.removeItem('dealguard_deal_prefill');
    }
  }, []);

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

  const getStageBadgeClass = (tone: 'danger' | 'warning' | 'success' | 'info' | 'neutral') => {
    switch (tone) {
      case 'danger':
        return 'bg-rose-500/10 text-rose-300 border border-rose-500/20';
      case 'warning':
        return 'bg-amber-500/10 text-amber-300 border border-amber-500/20';
      case 'success':
        return 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20';
      case 'info':
        return 'bg-blue-500/10 text-blue-300 border border-blue-500/20';
      default:
        return 'bg-zinc-800 text-zinc-400 border border-white/[0.06]';
    }
  };

  const filteredDeals = deals.filter((deal) => {
    const matchesSearch =
      deal.brand_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (deal.deliverables && deal.deliverables.toLowerCase().includes(searchQuery.toLowerCase()));

    const effective = computeEffectiveDealStage(deal, todayStr);
    const matchesStage = stageFilter === 'all' || effective.stage === stageFilter;

    return matchesSearch && matchesStage;
  });

  const handleDelete = async (id: string, brand: string) => {
    if (window.confirm(`Are you sure you want to delete the deal with ${brand}?`)) {
      setDeletingId(id);
      await deleteDeal(id);
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = exportDealsAsCsv(deals);
    const dateStamp = new Date().toISOString().split('T')[0];
    triggerFileDownload(`dealguard-deals-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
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
            Manage deliverables, invoice stages, usage windows, reminders, and renewals across every campaign.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {deals.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/[0.08] font-medium text-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}

          <button
            onClick={() => {
              setSelectedDealForEdit(null);
              setPrefillForModal(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs sm:text-sm transition-all shadow-sm active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Deal</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search deals by brand or deliverable..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-xs sm:text-sm text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-medium">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setStageFilter(opt.id)}
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                stageFilter === opt.id
                  ? 'bg-zinc-800 text-white font-semibold border border-white/[0.1]'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
              }`}
            >
              {opt.label}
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
              {searchQuery || stageFilter !== 'all' ? 'No matching deals found' : 'Your deal tracker is empty.'}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-sm mx-auto">
              {searchQuery || stageFilter !== 'all'
                ? 'Try a different search keyword or clear stage filters.'
                : 'Add your first brand deal or import details from a PDF brief to get started.'}
            </p>
          </div>
          {!searchQuery && stageFilter === 'all' && (
            <div>
              <button
                onClick={() => {
                  setSelectedDealForEdit(null);
                  setPrefillForModal(null);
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
              const effective = computeEffectiveDealStage(deal, todayStr);

              return (
                <div
                  key={deal.id}
                  className="p-4 sm:p-5 hover:bg-zinc-900/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  {/* Brand and deliverables */}
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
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
                        className={`text-[10px] font-mono px-2 py-0.5 rounded ${getStageBadgeClass(
                          effective.tone
                        )}`}
                      >
                        {effective.label}
                      </span>
                      {deal.renewed_from_deal_id && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-white/[0.08]">
                          Renewal
                        </span>
                      )}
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

                      {deal.reminder_config?.enabled && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                          <Bell className="w-3 h-3" />
                          <span>{REMINDER_DELIVERY_LABELS[deal.reminder_config.deliveryMethod]}</span>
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
                        setPrefillForModal(null);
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
          setPrefillForModal(null);
        }}
        dealToEdit={selectedDealForEdit}
        initialPrefill={prefillForModal}
      />
    </div>
  );
};
