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
        return 'dg-badge dg-badge-danger';
      case 'warning':
        return 'dg-badge dg-badge-warning';
      case 'success':
        return 'dg-badge dg-badge-success';
      case 'info':
        return 'dg-badge dg-badge-accent';
      default:
        return 'dg-badge dg-badge-neutral';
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
            Brand deals
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1">
            Manage deliverables, invoice stages, usage windows, reminders, and renewals across every campaign.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {deals.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="dg-btn dg-btn-secondary"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          )}

          <button
            onClick={() => {
              setSelectedDealForEdit(null);
              setPrefillForModal(null);
              setIsModalOpen(true);
            }}
            className="dg-btn dg-btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Add Deal</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search deals by brand or deliverable..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="dg-input pl-9"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[13px] font-medium">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setStageFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer border ${
                stageFilter === opt.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Deals List */}
      {loading ? (
        <div className="dg-card p-6 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="dg-skeleton h-20 w-full" />
          ))}
        </div>
      ) : filteredDeals.length === 0 ? (
        <div className="dg-card p-10 sm:p-12 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
              {searchQuery || stageFilter !== 'all' ? 'No matching deals found' : 'Your deal tracker is empty.'}
            </h3>
            <p className="text-[14px] text-[var(--text-secondary)] max-w-sm mx-auto">
              {searchQuery || stageFilter !== 'all'
                ? 'Try a different search keyword or clear stage filters.'
                : 'Add your first brand deal or import details from a PDF brief to get started.'}
            </p>
          </div>
          {!searchQuery && stageFilter === 'all' && (
            <div className="pt-1">
              <button
                onClick={() => {
                  setSelectedDealForEdit(null);
                  setPrefillForModal(null);
                  setIsModalOpen(true);
                }}
                className="dg-btn dg-btn-primary"
              >
                <Plus className="w-4 h-4" />
                <span>Add your first deal</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="dg-card overflow-hidden">
          <div className="divide-y divide-[var(--border)]">
            {filteredDeals.map((deal) => {
              const usage = getUsageStatus(deal);
              const followUp = getFollowUpStatus(deal);
              const effective = computeEffectiveDealStage(deal, todayStr);

              return (
                <div
                  key={deal.id}
                  className="p-4 sm:p-5 hover:bg-[var(--bg-surface-raised)]/55 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  {/* Brand and deliverables */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        onClick={() => navigate(`/app/deals/${deal.id}`)}
                        className="text-[16px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                      >
                        {deal.brand_name}
                      </span>
                      <span className="text-[14px] font-semibold text-[var(--text-secondary)] tabular-nums">
                        {formatCurrency(deal.deal_amount, deal.currency)}
                      </span>
                      <span className={getStageBadgeClass(effective.tone)}>
                        {effective.label}
                      </span>
                      {deal.renewed_from_deal_id && (
                        <span className="dg-badge dg-badge-neutral">Renewal</span>
                      )}
                    </div>

                    {deal.deliverables && (
                      <p className="text-[13px] text-[var(--text-secondary)]">{deal.deliverables}</p>
                    )}

                    {/* Metadata tags */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-[var(--text-muted)] pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>Payment:</span>
                        <strong
                          className={`font-medium capitalize tabular-nums ${
                            deal.payment_status === 'paid'
                              ? 'text-[var(--success-text)]'
                              : deal.payment_status === 'overdue'
                              ? 'text-[var(--danger-text)]'
                              : 'text-[var(--warning-text)]'
                          }`}
                        >
                          {deal.payment_status}
                          {deal.payment_due_date ? ` (${deal.payment_due_date})` : ''}
                        </strong>
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>Usage:</span>
                        <strong
                          className={`font-medium tabular-nums ${
                            usage.variant === 'danger'
                              ? 'text-[var(--danger-text)]'
                              : usage.variant === 'warning'
                              ? 'text-[var(--warning-text)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {usage.text}
                        </strong>
                      </span>

                      {deal.follow_up_date && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>Follow-up:</span>
                          <strong
                            className={`font-medium tabular-nums ${
                              followUp.variant === 'danger'
                                ? 'text-[var(--danger-text)]'
                                : followUp.variant === 'warning'
                                ? 'text-[var(--accent)]'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {followUp.text}
                          </strong>
                        </span>
                      )}

                      {deal.reminder_config?.enabled && (
                        <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
                          <Bell className="w-3.5 h-3.5" />
                          <span>{REMINDER_DELIVERY_LABELS[deal.reminder_config.deliveryMethod]}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions: View, Edit, Delete */}
                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    <button
                      onClick={() => navigate(`/app/deals/${deal.id}`)}
                      className="dg-btn dg-btn-sm dg-btn-secondary"
                    >
                      View
                    </button>

                    <button
                      onClick={() => {
                        setSelectedDealForEdit(deal);
                        setPrefillForModal(null);
                        setIsModalOpen(true);
                      }}
                      className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors cursor-pointer"
                      title="Edit deal"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleDelete(deal.id, deal.brand_name)}
                      disabled={deletingId === deal.id}
                      className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors disabled:opacity-50 cursor-pointer"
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
