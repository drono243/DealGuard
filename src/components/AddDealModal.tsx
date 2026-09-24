import React, { useState, useEffect } from 'react';
import { X, Calendar, DollarSign, Shield, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { useDeals } from '../contexts/DealsContext';
import { DbDeal, PaymentStatus, DealStatus, UsageType } from '../types';

interface AddDealModalProps {
  isOpen: boolean;
  onClose: () => void;
  dealToEdit?: DbDeal | null;
}

export const AddDealModal: React.FC<AddDealModalProps> = ({
  isOpen,
  onClose,
  dealToEdit,
}) => {
  const { addDeal, updateDeal } = useDeals();

  const [brandName, setBrandName] = useState('');
  const [dealAmount, setDealAmount] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [deliverables, setDeliverables] = useState('');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [usageStartDate, setUsageStartDate] = useState('');
  const [usageEndDate, setUsageEndDate] = useState('');
  const [usageType, setUsageType] = useState<UsageType>('none');
  const [followUpDate, setFollowUpDate] = useState('');
  const [dealStatus, setDealStatus] = useState<DealStatus>('active');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Live validation for usage rights dates
  const isUsageDateInvalid = Boolean(
    usageStartDate && usageEndDate && usageEndDate < usageStartDate
  );

  const resetForm = () => {
    setBrandName('');
    setDealAmount('');
    setCurrency('INR');
    setDeliverables('');
    setPaymentDueDate('');
    setPaymentStatus('pending');
    setUsageStartDate('');
    setUsageEndDate('');
    setUsageType('none');
    setFollowUpDate('');
    setDealStatus('active');
    setNotes('');
  };

  const handleClose = () => {
    if (saving) return;
    if (!dealToEdit) {
      resetForm();
    }
    setError(null);
    setSuccessMessage(null);
    onClose();
  };

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !saving) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving]);

  useEffect(() => {
    if (dealToEdit) {
      setBrandName(dealToEdit.brand_name || '');
      setDealAmount(dealToEdit.deal_amount?.toString() || '');
      setCurrency(dealToEdit.currency || 'INR');
      setDeliverables(dealToEdit.deliverables || '');
      setPaymentDueDate(dealToEdit.payment_due_date || '');
      setPaymentStatus(dealToEdit.payment_status || 'pending');
      setUsageStartDate(dealToEdit.usage_start_date || '');
      setUsageEndDate(dealToEdit.usage_end_date || '');
      setUsageType(dealToEdit.usage_type || 'none');
      setFollowUpDate(dealToEdit.follow_up_date || '');
      setDealStatus(dealToEdit.deal_status || 'active');
      setNotes(dealToEdit.notes || '');
    } else {
      resetForm();
    }
    setError(null);
    setSuccessMessage(null);
  }, [dealToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || successMessage) return; // Prevent duplicate submissions while saving or after success

    setError(null);

    if (!brandName.trim()) {
      setError('Please provide a brand name.');
      return;
    }

    const amountNum = parseFloat(dealAmount);
    if (isNaN(amountNum) || amountNum < 0) {
      setError('Please enter a valid deal amount.');
      return;
    }

    if (isUsageDateInvalid) {
      setError('Usage end date cannot be earlier than usage start date.');
      return;
    }

    setSaving(true);

    const payload = {
      brand_name: brandName.trim(),
      deal_amount: amountNum,
      currency,
      deliverables: deliverables.trim(),
      payment_due_date: paymentDueDate || null,
      payment_status: paymentStatus,
      usage_start_date: usageStartDate || null,
      usage_end_date: usageEndDate || null,
      usage_type: usageType,
      follow_up_date: followUpDate || null,
      deal_status: dealStatus,
      notes: notes.trim(),
    };

    let resultError: string | null = null;

    try {
      if (dealToEdit) {
        const res = await updateDeal(dealToEdit.id, payload);
        resultError = res.error;
      } else {
        const res = await addDeal(payload);
        resultError = res.error;
      }
    } catch (err: any) {
      resultError = err.message || 'Failed to save deal.';
    }

    if (resultError) {
      // Keep entered data for retry if API fails
      setSaving(false);
      setError(resultError);
      setSuccessMessage(null);
    } else {
      // API confirmed success: reset form to clean state and notify
      setSaving(false);
      if (!dealToEdit) {
        resetForm();
      }
      setSuccessMessage(dealToEdit ? 'Deal updated successfully!' : 'Deal saved successfully!');
      setTimeout(() => {
        handleClose();
      }, 750);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl bg-[#0e1017] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between bg-zinc-900/50">
          <div>
            <h2 id="deal-modal-title" className="text-lg font-semibold text-white">
              {dealToEdit ? 'Edit Brand Deal' : 'Add New Brand Deal'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Track deliverables, payments, usage rights, and follow-up milestones.
            </p>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-xs sm:text-sm">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Section: General Info */}
          <div className="space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
              Deal Overview
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-zinc-300 font-medium mb-1">
                  Brand name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NovaSkin, Nike, Spotify"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-zinc-300 font-medium mb-1">
                  Amount *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  placeholder="e.g. 25000"
                  value={dealAmount}
                  onChange={(e) => setDealAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-zinc-300 font-medium mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none font-mono text-xs"
                >
                  <option value="INR">₹ INR</option>
                  <option value="USD">$ USD</option>
                  <option value="EUR">€ EUR</option>
                  <option value="GBP">£ GBP</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 font-medium mb-1">
                Deliverables
              </label>
              <input
                type="text"
                placeholder="e.g. 1 Dedicated YouTube Video, 2 Instagram Reels, 30s Integration"
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Section: Payments & Milestones */}
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
              Payment & Status
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Payment due date
                </label>
                <input
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Payment status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section: Usage Rights */}
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
              Usage Rights & Licensing
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Usage type
                </label>
                <select
                  value={usageType}
                  onChange={(e) => setUsageType(e.target.value as UsageType)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none text-xs"
                >
                  <option value="none">None (Organic Only)</option>
                  <option value="organic">Organic usage</option>
                  <option value="paid_ads">Paid ads only</option>
                  <option value="paid_and_organic">Paid + Organic</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Usage start date
                </label>
                <input
                  type="date"
                  value={usageStartDate}
                  onChange={(e) => setUsageStartDate(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-zinc-900/90 border ${
                    isUsageDateInvalid ? 'border-rose-500/60' : 'border-white/[0.08]'
                  } text-white focus:border-zinc-400 focus:outline-none font-mono text-xs`}
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Usage end date
                </label>
                <input
                  type="date"
                  value={usageEndDate}
                  onChange={(e) => setUsageEndDate(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg bg-zinc-900/90 border ${
                    isUsageDateInvalid ? 'border-rose-500 focus:border-rose-400' : 'border-white/[0.08]'
                  } text-white focus:border-zinc-400 focus:outline-none font-mono text-xs`}
                />
              </div>
            </div>

            {isUsageDateInvalid && (
              <p className="text-xs text-rose-400 font-medium flex items-center gap-1.5 pt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Usage end date cannot be earlier than usage start date.</span>
              </p>
            )}
          </div>

          {/* Section: Follow-up & Deal State */}
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
              Follow-up & Workflow
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Follow-up date
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Deal lifecycle status
                </label>
                <select
                  value={dealStatus}
                  onChange={(e) => setDealStatus(e.target.value as DealStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 font-medium mb-1">
                Internal notes
              </label>
              <textarea
                rows={2}
                placeholder="Key terms, contact person, or rate negotiation details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none text-xs"
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="save-deal-submit-btn"
              type="submit"
              disabled={saving || Boolean(successMessage)}
              className="px-5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : successMessage ? (dealToEdit ? 'Updated!' : 'Saved!') : dealToEdit ? 'Update deal' : 'Save deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
