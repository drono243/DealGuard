import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Shield,
  Clock,
  Edit2,
  Trash2,
  CheckCircle2,
  FileText,
  AlertCircle
} from 'lucide-react';
import { useDeals } from '../../contexts/DealsContext';
import { useRouter } from '../../contexts/RouterContext';
import { AddDealModal } from '../../components/AddDealModal';

interface DealDetailViewProps {
  dealId: string;
}

export const DealDetailView: React.FC<DealDetailViewProps> = ({ dealId }) => {
  const { deals, deleteDeal } = useDeals();
  const { navigate } = useRouter();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const deal = deals.find((d) => d.id === dealId);

  if (!deal) {
    return (
      <div className="p-8 text-center rounded-xl bg-[#0d0f14] border border-white/[0.08] space-y-4">
        <p className="text-zinc-400 text-sm">Deal not found or has been removed.</p>
        <button
          onClick={() => navigate('/app/deals')}
          className="px-4 py-2 rounded-lg bg-zinc-800 text-white text-xs font-medium"
        >
          Back to all deals
        </button>
      </div>
    );
  }

  const formatCurrency = (val: number, cur: string = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: cur || 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleDelete = async () => {
    if (window.confirm(`Are you sure you want to permanently delete the deal with ${deal.brand_name}?`)) {
      setIsDeleting(true);
      await deleteDeal(deal.id);
      navigate('/app/deals');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl animate-in fade-in duration-200">
      {/* Back link */}
      <button
        onClick={() => navigate('/app/deals')}
        className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to deals</span>
      </button>

      {/* Main Header Card */}
      <div className="p-6 rounded-2xl bg-[#0d0f14] border border-white/[0.08] shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white tracking-tight">
                {deal.brand_name}
              </h1>
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded capitalize ${
                  deal.deal_status === 'active'
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                    : deal.deal_status === 'completed'
                    ? 'bg-zinc-800 text-zinc-300'
                    : 'bg-rose-500/10 text-rose-300'
                }`}
              >
                {deal.deal_status}
              </span>
            </div>
            <p className="text-xl font-mono font-semibold text-zinc-200 mt-2">
              {formatCurrency(deal.deal_amount, deal.currency)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-xs font-medium transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              onClick={handleDelete}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Deliverables */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Deliverables
          </span>
          <p className="text-sm text-zinc-200 font-medium">
            {deal.deliverables || 'No specific deliverables entered'}
          </p>
        </div>

        {/* 3 Core Pillars in Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/[0.06]">
          {/* Payment Details */}
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <CreditCard className="w-4 h-4 text-zinc-300" />
              <span>PAYMENT</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Status</div>
              <div
                className={`text-sm font-semibold capitalize font-mono ${
                  deal.payment_status === 'paid'
                    ? 'text-emerald-400'
                    : deal.payment_status === 'overdue'
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              >
                {deal.payment_status}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Due Date</div>
              <div className="text-xs font-mono text-zinc-200">
                {deal.payment_due_date || 'Not specified'}
              </div>
            </div>
          </div>

          {/* Usage Rights Details */}
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <Shield className="w-4 h-4 text-zinc-300" />
              <span>USAGE RIGHTS</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">License Type</div>
              <div className="text-sm font-medium text-zinc-200 capitalize">
                {deal.usage_type.replace(/_/g, ' ')}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Period</div>
              <div className="text-xs font-mono text-zinc-300">
                {deal.usage_start_date ? `${deal.usage_start_date} → ${deal.usage_end_date || 'Ongoing'}` : 'No period set'}
              </div>
            </div>
          </div>

          {/* Follow-up Details */}
          <div className="p-4 rounded-xl bg-zinc-900/50 border border-white/[0.05] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <Clock className="w-4 h-4 text-zinc-300" />
              <span>FOLLOW-UP</span>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Scheduled Date</div>
              <div className="text-sm font-mono font-medium text-zinc-200">
                {deal.follow_up_date || 'None scheduled'}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400">Status</div>
              <div className="text-xs text-zinc-300">
                {deal.follow_up_date ? 'Awaiting next touchpoint' : 'Up to date'}
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {deal.notes && (
          <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Internal Notes
            </span>
            <p className="text-xs sm:text-sm text-zinc-300 bg-zinc-900/40 p-3.5 rounded-lg border border-white/[0.05] whitespace-pre-wrap">
              {deal.notes}
            </p>
          </div>
        )}

        {/* Metadata Footer */}
        <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>Created: {new Date(deal.created_at).toLocaleDateString()}</span>
          <span>ID: {deal.id.substring(0, 12)}...</span>
        </div>
      </div>

      <AddDealModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        dealToEdit={deal}
      />
    </div>
  );
};
