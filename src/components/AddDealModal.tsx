import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Upload,
  FileText,
  ChevronDown,
  ChevronUp,
  Bell,
} from 'lucide-react';
import { useDeals } from '../contexts/DealsContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  DbDeal,
  ExtractedDealPrefill,
  PaymentStatus,
  ReminderConfig,
  ReminderDeliveryMethod,
  ReminderFrequency,
  ReminderMode,
  ReminderTimingPreset,
  UsageType,
  WorkflowStage,
} from '../types';
import {
  computeSuggestedFollowUpDate,
  DEFAULT_REMINDER_CONFIG,
  mapWorkflowToDbStatus,
  normalizeReminderConfig,
  REMINDER_DELIVERY_LABELS,
  REMINDER_FREQUENCY_LABELS,
  REMINDER_MODE_LABELS,
  REMINDER_TIMING_LABELS,
  WORKFLOW_STAGE_LABELS,
} from '../lib/dealLifecycle';

interface AddDealModalProps {
  isOpen: boolean;
  onClose: () => void;
  dealToEdit?: DbDeal | null;
  initialPrefill?: ExtractedDealPrefill | null;
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  'draft',
  'active',
  'delivered',
  'invoice_sent',
  'overdue',
  'paid',
  'rights_expiring',
  'renewed',
  'closed',
  'cancelled',
];

export const AddDealModal: React.FC<AddDealModalProps> = ({
  isOpen,
  onClose,
  dealToEdit,
  initialPrefill,
}) => {
  const { addDeal, updateDeal } = useDeals();
  const { session } = useAuth();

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
  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>('active');
  const [reminderConfig, setReminderConfig] = useState<ReminderConfig>(DEFAULT_REMINDER_CONFIG);
  const [notes, setNotes] = useState('');

  // Smart Fill from Contract / Invoice
  const [showSmartFill, setShowSmartFill] = useState(false);
  const [smartFillText, setSmartFillText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractFeedback, setExtractFeedback] = useState<{
    confidence: 'high' | 'medium' | 'low';
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isUsageDateInvalid = Boolean(
    usageStartDate && usageEndDate && usageEndDate < usageStartDate
  );

  const applyPrefill = (prefill: ExtractedDealPrefill) => {
    if (prefill.brand_name) setBrandName(prefill.brand_name);
    if (typeof prefill.deal_amount === 'number' && !isNaN(prefill.deal_amount)) {
      setDealAmount(String(prefill.deal_amount));
    }
    if (prefill.currency) setCurrency(prefill.currency);
    if (prefill.deliverables) setDeliverables(prefill.deliverables);
    if (prefill.payment_due_date) setPaymentDueDate(prefill.payment_due_date);
    if (prefill.payment_status) setPaymentStatus(prefill.payment_status);
    if (prefill.usage_type) setUsageType(prefill.usage_type);
    if (prefill.usage_start_date) setUsageStartDate(prefill.usage_start_date);
    if (prefill.usage_end_date) setUsageEndDate(prefill.usage_end_date);
    if (prefill.follow_up_date) setFollowUpDate(prefill.follow_up_date);
    if (prefill.notes) setNotes(prefill.notes);

    if (prefill.confidence || prefill.extractionNotes) {
      setExtractFeedback({
        confidence: prefill.confidence || 'medium',
        message:
          prefill.extractionNotes ||
          'Review extracted amounts, usage windows, and dates before saving.',
      });
    }
  };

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
    setWorkflowStage('active');
    setReminderConfig(DEFAULT_REMINDER_CONFIG);
    setNotes('');
    setSmartFillText('');
    setExtractFeedback(null);
    setShowSmartFill(false);
  };

  const handleClose = () => {
    if (saving || extracting) return;
    if (!dealToEdit) {
      resetForm();
    }
    setError(null);
    setSuccessMessage(null);
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !saving && !extracting) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, extracting]);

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
      setWorkflowStage(
        dealToEdit.workflow_stage ||
          (dealToEdit.deal_status === 'cancelled'
            ? 'cancelled'
            : dealToEdit.deal_status === 'completed'
            ? 'closed'
            : dealToEdit.payment_status === 'paid'
            ? 'paid'
            : dealToEdit.payment_status === 'overdue'
            ? 'overdue'
            : 'active')
      );
      setReminderConfig(normalizeReminderConfig(dealToEdit.reminder_config));
      setNotes(dealToEdit.notes || '');
      setShowSmartFill(false);
      setExtractFeedback(null);
    } else {
      resetForm();
      if (initialPrefill) {
        applyPrefill(initialPrefill);
      }
    }
    setError(null);
    setSuccessMessage(null);
  }, [dealToEdit, initialPrefill, isOpen]);

  if (!isOpen) return null;

  const resolveAccessToken = async (): Promise<string | null> => {
    let token = session?.access_token || null;
    if (isSupabaseConfigured) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          token = data.session.access_token;
        }
      } catch {
        // fallback to existing token
      }
    }
    return token;
  };

  const runAiDealExtraction = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 20) {
      setError('Please paste at least 20 characters from a contract, brief, or invoice to extract deal details.');
      return;
    }

    setExtracting(true);
    setError(null);
    try {
      const token = await resolveAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/deals/extract-deal', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: trimmed }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not extract deal details from the document.');
      }

      applyPrefill(data as ExtractedDealPrefill);
      setShowSmartFill(false);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to extract deal details.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSmartFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setError('File size exceeds 20MB limit.');
      return;
    }

    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    const isText =
      file.name.toLowerCase().endsWith('.txt') ||
      file.name.toLowerCase().endsWith('.md') ||
      file.type === 'text/plain';

    if (!isPdf && !isText) {
      setError('Unsupported file format. Upload a .pdf contract/invoice or .txt/.md file.');
      return;
    }

    if (isText) {
      const content = await file.text().catch(() => '');
      if (!content.trim()) {
        setError('Could not read file text.');
        return;
      }
      setSmartFillText(content.slice(0, 15000));
      await runAiDealExtraction(content);
      return;
    }

    setExtracting(true);
    setError(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const token = await resolveAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const pdfRes = await fetch('/api/deals/extract-pdf', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileData: base64Data,
          fileName: file.name,
          fileSize: file.size,
        }),
      });
      const pdfData = await pdfRes.json().catch(() => ({}));
      if (!pdfRes.ok || typeof pdfData?.text !== 'string') {
        throw new Error(pdfData?.error || 'Could not read text from that PDF.');
      }

      setSmartFillText(pdfData.text.slice(0, 15000));
      await runAiDealExtraction(pdfData.text);
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to read PDF.');
      setExtracting(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAutoSuggestFollowUp = () => {
    const suggested = computeSuggestedFollowUpDate(paymentDueDate, reminderConfig.timingPreset);
    if (suggested) {
      setFollowUpDate(suggested);
    } else {
      setError('Set a payment due date first to auto-calculate your reminder date.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || successMessage) return;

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

    const resolvedStatus = mapWorkflowToDbStatus(workflowStage, 'active');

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
      deal_status: resolvedStatus,
      workflow_stage: workflowStage,
      reminder_config: reminderConfig,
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
    } catch (err: unknown) {
      resultError = (err as Error).message || 'Failed to save deal.';
    }

    if (resultError) {
      setSaving(false);
      setError(resultError);
      setSuccessMessage(null);
    } else {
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
              Import from a brief/invoice or log deliverables, payment dates, usage rights, and reminders manually.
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

          {/* Smart Fill from Contract / Invoice (New deals) */}
          {!dealToEdit && (
            <div className="rounded-xl bg-zinc-900/60 border border-white/[0.08] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSmartFill((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-zinc-900/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <span className="text-xs font-semibold text-white block">
                      Smart Fill from Contract, Brief, or Invoice
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      Upload a PDF or paste deal text to pre-fill fields automatically
                    </span>
                  </div>
                </div>
                {showSmartFill ? (
                  <ChevronUp className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                )}
              </button>

              {showSmartFill && (
                <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] space-y-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,application/pdf"
                    onChange={handleSmartFileUpload}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={extracting}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-white/[0.08] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{extracting ? 'Extracting...' : 'Upload Contract / Invoice PDF'}</span>
                    </button>
                    <span className="text-[11px] text-zinc-500">
                      or paste text below
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={smartFillText}
                    onChange={(e) => setSmartFillText(e.target.value)}
                    placeholder="Paste brand brief, agreement snippet, or invoice summary (e.g. 'GlowBotanics • INR 45,000 • Net 45 • 2 Reels + 60-day paid usage')..."
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950/90 border border-white/[0.08] text-zinc-100 placeholder-zinc-500 text-xs font-mono focus:border-zinc-400 focus:outline-none"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-500">
                      AI-assisted extraction — always review fields before saving.
                    </span>
                    <button
                      type="button"
                      disabled={extracting || smartFillText.trim().length < 20}
                      onClick={() => runAiDealExtraction(smartFillText)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{extracting ? 'Extracting...' : 'Extract Deal Fields'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {extractFeedback && (
            <div className="p-3 rounded-lg bg-emerald-500/[0.07] border border-emerald-500/25 text-xs flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-zinc-100">Fields pre-filled from document</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-zinc-800 text-zinc-300 border border-white/[0.08]">
                    Confidence: {extractFeedback.confidence}
                  </span>
                </div>
                <p className="text-zinc-400 text-[11px]">{extractFeedback.message}</p>
              </div>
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
                  placeholder="e.g. GlowBotanics, Nike, Spotify"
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

          {/* Section: Payments & Workflow */}
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
              Payment & Workflow Stage
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Payment due date
                </label>
                <input
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white placeholder-zinc-500 focus:border-zinc-400 focus:outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Payment status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => {
                    const nextPay = e.target.value as PaymentStatus;
                    setPaymentStatus(nextPay);
                    if (nextPay === 'paid' && workflowStage !== 'closed' && workflowStage !== 'renewed') {
                      setWorkflowStage('paid');
                    } else if (nextPay === 'overdue' && workflowStage !== 'cancelled') {
                      setWorkflowStage('overdue');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none text-xs"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Workflow stage
                </label>
                <select
                  value={workflowStage}
                  onChange={(e) => setWorkflowStage(e.target.value as WorkflowStage)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none text-xs"
                >
                  {WORKFLOW_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {WORKFLOW_STAGE_LABELS[stage]}
                    </option>
                  ))}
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

          {/* Section: Follow-up & Reminder Controls */}
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-zinc-400" />
                <span>Follow-Up & Reminder Preferences</span>
              </h3>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderConfig.enabled}
                  onChange={(e) =>
                    setReminderConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="rounded border-white/20 bg-zinc-900 text-emerald-500"
                />
                <span>Enable reminder tracking</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-zinc-300 font-medium">
                    Next follow-up date
                  </label>
                  {paymentDueDate && (
                    <button
                      type="button"
                      onClick={handleAutoSuggestFollowUp}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 underline underline-offset-2 cursor-pointer"
                    >
                      Auto-fill from due date
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-medium mb-1">
                  Reminder timing preset
                </label>
                <select
                  value={reminderConfig.timingPreset}
                  onChange={(e) =>
                    setReminderConfig((prev) => ({
                      ...prev,
                      timingPreset: e.target.value as ReminderTimingPreset,
                    }))
                  }
                  disabled={!reminderConfig.enabled}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white focus:border-zinc-400 focus:outline-none text-xs disabled:opacity-50"
                >
                  {(Object.keys(REMINDER_TIMING_LABELS) as ReminderTimingPreset[]).map((k) => (
                    <option key={k} value={k}>
                      {REMINDER_TIMING_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {reminderConfig.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-400 text-[11px] font-medium mb-1">
                    Delivery channel
                  </label>
                  <select
                    value={reminderConfig.deliveryMethod}
                    onChange={(e) =>
                      setReminderConfig((prev) => ({
                        ...prev,
                        deliveryMethod: e.target.value as ReminderDeliveryMethod,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:border-zinc-400 focus:outline-none"
                  >
                    {(Object.keys(REMINDER_DELIVERY_LABELS) as ReminderDeliveryMethod[]).map((k) => (
                      <option key={k} value={k}>
                        {REMINDER_DELIVERY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 text-[11px] font-medium mb-1">
                    Repeat cadence
                  </label>
                  <select
                    value={reminderConfig.frequency}
                    onChange={(e) =>
                      setReminderConfig((prev) => ({
                        ...prev,
                        frequency: e.target.value as ReminderFrequency,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:border-zinc-400 focus:outline-none"
                  >
                    {(Object.keys(REMINDER_FREQUENCY_LABELS) as ReminderFrequency[]).map((k) => (
                      <option key={k} value={k}>
                        {REMINDER_FREQUENCY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 text-[11px] font-medium mb-1">
                    Automation mode
                  </label>
                  <select
                    value={reminderConfig.mode}
                    onChange={(e) =>
                      setReminderConfig((prev) => ({
                        ...prev,
                        mode: e.target.value as ReminderMode,
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/90 border border-white/[0.08] text-white text-xs focus:border-zinc-400 focus:outline-none"
                  >
                    {(Object.keys(REMINDER_MODE_LABELS) as ReminderMode[]).map((k) => (
                      <option key={k} value={k}>
                        {REMINDER_MODE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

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
