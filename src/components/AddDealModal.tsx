import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  ChevronDown,
  Calendar,
} from 'lucide-react';
import { useDeals } from '../contexts/DealsContext';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { supabase, isSupabaseReady } from '../lib/supabase';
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
  isValidSingleEmail,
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
  const { isPremium } = useSubscription();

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
  const modalPanelRef = useRef<HTMLDivElement>(null);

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

    if (prefill.brand_contact_email || prefill.brand_contact_name) {
      setReminderConfig((prev) => ({
        ...prev,
        brandContactEmail: prefill.brand_contact_email
          ? prefill.brand_contact_email.trim().toLowerCase().slice(0, 254)
          : prev.brandContactEmail || '',
        brandContactName: prefill.brand_contact_name
          ? prefill.brand_contact_name.trim().slice(0, 80)
          : prev.brandContactName || '',
        // Consent must always stay unchecked on pre-fill
        brandConsentConfirmed: false,
      }));
    }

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
      if (!isOpen) return;
      if (e.key === 'Escape' && !saving && !extracting) {
        handleClose();
        return;
      }
      if (e.key === 'Tab' && modalPanelRef.current) {
        const focusable = modalPanelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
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
    if (isSupabaseReady()) {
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

    if (reminderConfig.enabled && reminderConfig.mode === 'auto_email') {
      if (!isPremium) {
        setError('An active DealGuard Pro trial or subscription is required for automatic email reminders.');
        return;
      }
      if (reminderConfig.emailBrandContact) {
        if (!isValidSingleEmail(reminderConfig.brandContactEmail)) {
          setError('Please enter a valid brand contact email address.');
          return;
        }
        if (!reminderConfig.brandConsentConfirmed) {
          setError('Please confirm you have permission to email this contact about this payment.');
          return;
        }
      }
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
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4 bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={modalPanelRef}
        className="dg-modal-panel relative w-full sm:max-w-[680px] h-[100dvh] sm:h-auto sm:max-h-[90vh] bg-[var(--bg-surface)] border border-[var(--border)] sm:rounded-2xl overflow-hidden flex flex-col"
      >
        {/* Sticky Modal Header */}
        <div className="shrink-0 px-6 sm:px-8 py-5 border-b border-[var(--border)] bg-[var(--bg-surface)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="deal-modal-title"
              className="text-[20px] font-semibold tracking-[-0.015em] leading-[1.25] text-[var(--text-primary)]"
            >
              {dealToEdit ? 'Edit brand deal' : 'Add new brand deal'}
            </h2>
            <p className="text-[14px] text-[var(--text-muted)] mt-1 leading-[1.45]">
              Import from a brief or invoice, or log deliverables, payment dates, usage rights, and reminders manually.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="shrink-0 w-10 h-10 sm:w-9 sm:h-9 -mr-1.5 -mt-0.5 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form wrapper so body scrolls and footer sticks cleanly */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 space-y-7">
            {error && (
              <div role="alert" className="p-3.5 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3.5 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-[13px] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Smart Fill Collapsible Panel (New deals) */}
            {!dealToEdit && (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-raised)]/60 overflow-hidden transition-colors">
                <button
                  type="button"
                  onClick={() => setShowSmartFill((prev) => !prev)}
                  aria-expanded={showSmartFill}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-raised)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      <Upload className="w-4 h-4" strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[14px] font-medium text-[var(--text-primary)] leading-snug">
                        Smart fill from contract or invoice
                      </span>
                      <span className="block text-[12px] text-[var(--text-muted)] mt-0.5">
                        Upload a PDF or paste brief text to pre-fill deal fields automatically
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
                      showSmartFill ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    showSmartFill ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-4 pb-4 pt-3 border-t border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.txt,.md,application/pdf"
                        onChange={handleSmartFileUpload}
                        className="hidden"
                      />

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={extracting}
                          onClick={() => fileInputRef.current?.click()}
                          className="dg-btn dg-btn-secondary dg-btn-sm"
                        >
                          <Upload className="w-4 h-4 text-[var(--accent)]" />
                          <span>{extracting ? 'Extracting...' : 'Upload PDF or text file'}</span>
                        </button>
                        <span className="text-[12px] text-[var(--text-muted)]">
                          or paste agreement text below
                        </span>
                      </div>

                      <textarea
                        rows={3}
                        value={smartFillText}
                        onChange={(e) => setSmartFillText(e.target.value)}
                        placeholder="Paste brand brief, agreement snippet, or invoice summary (e.g. 'GlowBotanics, INR 45,000, Net 45, 2 Reels + 60-day paid usage')..."
                        className="dg-textarea text-[13px]"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="dg-helper">
                          Always review extracted dates and amounts before saving.
                        </span>
                        <button
                          type="button"
                          disabled={extracting || smartFillText.trim().length < 20}
                          onClick={() => runAiDealExtraction(smartFillText)}
                          className="dg-btn dg-btn-primary dg-btn-sm"
                        >
                          <FileText className="w-4 h-4" />
                          <span>{extracting ? 'Extracting...' : 'Extract fields'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {extractFeedback && (
              <div className="p-3.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[13px] flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">
                      Fields pre-filled from document
                    </span>
                    <span className="dg-badge dg-badge-neutral capitalize">
                      Confidence: {extractFeedback.confidence}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">{extractFeedback.message}</p>
                </div>
              </div>
            )}

            {/* Section 1: Deal overview */}
            <section className="space-y-4">
              <div>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                  Deal overview
                </h3>
                <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                  Core brand details, total fee, and contracted deliverables.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="deal-brand-name" className="dg-label mb-1.5">
                    Brand name
                    <span className="text-[var(--danger-text)] ml-0.5" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="deal-brand-name"
                    type="text"
                    required
                    placeholder="e.g. GlowBotanics, Nike, Spotify"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="dg-input"
                  />
                </div>

                {/* Amount + Currency in 2:1 row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="deal-amount" className="dg-label mb-1.5">
                      Deal amount
                      <span className="text-[var(--danger-text)] ml-0.5" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="deal-amount"
                      type="number"
                      required
                      min="0"
                      step="any"
                      placeholder="e.g. 25000"
                      value={dealAmount}
                      onChange={(e) => setDealAmount(e.target.value)}
                      className="dg-input tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="deal-currency" className="dg-label mb-1.5">
                      Currency
                    </label>
                    <div className="relative">
                      <select
                        id="deal-currency"
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="dg-select tabular-nums"
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-deliverables" className="dg-label mb-1.5">
                    Deliverables
                  </label>
                  <textarea
                    id="deal-deliverables"
                    rows={2}
                    placeholder="e.g. 1 Dedicated YouTube Video, 2 Instagram Reels, 30s Integration"
                    value={deliverables}
                    onChange={(e) => setDeliverables(e.target.value)}
                    className="dg-textarea"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Payment */}
            <section className="pt-6 border-t border-[var(--border)] space-y-4">
              <div>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                  Payment
                </h3>
                <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                  Invoice timeline, payout status, and current stage in your workflow.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="deal-payment-due-date" className="dg-label mb-1.5">
                    Due date
                  </label>
                  <div className="relative">
                    <input
                      id="deal-payment-due-date"
                      type="date"
                      value={paymentDueDate}
                      onChange={(e) => setPaymentDueDate(e.target.value)}
                      className="dg-date-input"
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-payment-status" className="dg-label mb-1.5">
                    Payment status
                  </label>
                  <div className="relative">
                    <select
                      id="deal-payment-status"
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
                      className="dg-select"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="overdue">Overdue</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-workflow-stage" className="dg-label mb-1.5">
                    Workflow stage
                  </label>
                  <div className="relative">
                    <select
                      id="deal-workflow-stage"
                      value={workflowStage}
                      onChange={(e) => setWorkflowStage(e.target.value as WorkflowStage)}
                      className="dg-select"
                    >
                      {WORKFLOW_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {WORKFLOW_STAGE_LABELS[stage]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Usage rights */}
            <section className="pt-6 border-t border-[var(--border)] space-y-4">
              <div>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                  Usage rights
                </h3>
                <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                  Track licensing scope and expiration dates so paid usage never runs unchecked.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="deal-usage-type" className="dg-label mb-1.5">
                    Usage type
                  </label>
                  <div className="relative">
                    <select
                      id="deal-usage-type"
                      value={usageType}
                      onChange={(e) => setUsageType(e.target.value as UsageType)}
                      className="dg-select"
                    >
                      <option value="none">None (Organic only)</option>
                      <option value="organic">Organic usage</option>
                      <option value="paid_ads">Paid ads only</option>
                      <option value="paid_and_organic">Paid + Organic</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-usage-start" className="dg-label mb-1.5">
                    Start date
                  </label>
                  <div className="relative">
                    <input
                      id="deal-usage-start"
                      type="date"
                      value={usageStartDate}
                      onChange={(e) => setUsageStartDate(e.target.value)}
                      className={`dg-date-input ${isUsageDateInvalid ? 'dg-input-error' : ''}`}
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-usage-end" className="dg-label mb-1.5">
                    End date
                  </label>
                  <div className="relative">
                    <input
                      id="deal-usage-end"
                      type="date"
                      value={usageEndDate}
                      onChange={(e) => setUsageEndDate(e.target.value)}
                      className={`dg-date-input ${isUsageDateInvalid ? 'dg-input-error' : ''}`}
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {isUsageDateInvalid && (
                <p className="text-[12px] text-[var(--danger-text)] font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Usage end date cannot be earlier than usage start date.</span>
                </p>
              )}
            </section>

            {/* Section 4: Reminders */}
            <section className="pt-6 border-t border-[var(--border)] space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                    Reminders
                  </h3>
                  <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                    Schedule follow-ups for pending invoices and expiring usage windows.
                  </p>
                </div>

                <label className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer select-none pt-0.5">
                  <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                    Enable reminder tracking
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={reminderConfig.enabled}
                    aria-label="Enable reminder tracking"
                    onClick={() =>
                      setReminderConfig((prev) => ({ ...prev, enabled: !prev.enabled }))
                    }
                    className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] cursor-pointer ${
                      reminderConfig.enabled
                        ? 'bg-[var(--accent)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        reminderConfig.enabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="deal-follow-up-date" className="dg-label">
                      Next follow-up date
                    </label>
                    {paymentDueDate && (
                      <button
                        type="button"
                        onClick={handleAutoSuggestFollowUp}
                        className="text-[12px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors cursor-pointer"
                      >
                        Auto-fill from due date
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="deal-follow-up-date"
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="dg-date-input"
                    />
                    <Calendar className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div className={`transition-opacity duration-150 ${reminderConfig.enabled ? '' : 'opacity-45'}`}>
                  <label htmlFor="deal-timing-preset" className="dg-label mb-1.5">
                    Reminder timing preset
                  </label>
                  <div className="relative">
                    <select
                      id="deal-timing-preset"
                      value={reminderConfig.timingPreset}
                      onChange={(e) =>
                        setReminderConfig((prev) => ({
                          ...prev,
                          timingPreset: e.target.value as ReminderTimingPreset,
                        }))
                      }
                      disabled={!reminderConfig.enabled}
                      className="dg-select"
                    >
                      {(Object.keys(REMINDER_TIMING_LABELS) as ReminderTimingPreset[]).map((k) => (
                        <option key={k} value={k}>
                          {REMINDER_TIMING_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-3 gap-4 transition-opacity duration-150 ${
                  reminderConfig.enabled ? '' : 'opacity-45'
                }`}
              >
                <div>
                  <label htmlFor="deal-delivery-method" className="dg-label mb-1.5">
                    Delivery channel
                  </label>
                  <div className="relative">
                    <select
                      id="deal-delivery-method"
                      value={reminderConfig.deliveryMethod}
                      disabled={!reminderConfig.enabled}
                      onChange={(e) =>
                        setReminderConfig((prev) => ({
                          ...prev,
                          deliveryMethod: e.target.value as ReminderDeliveryMethod,
                        }))
                      }
                      className="dg-select"
                    >
                      {(Object.keys(REMINDER_DELIVERY_LABELS) as ReminderDeliveryMethod[]).map((k) => (
                        <option key={k} value={k}>
                          {REMINDER_DELIVERY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-repeat-cadence" className="dg-label mb-1.5">
                    Repeat cadence
                  </label>
                  <div className="relative">
                    <select
                      id="deal-repeat-cadence"
                      value={reminderConfig.frequency}
                      disabled={!reminderConfig.enabled}
                      onChange={(e) =>
                        setReminderConfig((prev) => ({
                          ...prev,
                          frequency: e.target.value as ReminderFrequency,
                        }))
                      }
                      className="dg-select"
                    >
                      {(Object.keys(REMINDER_FREQUENCY_LABELS) as ReminderFrequency[]).map((k) => (
                        <option key={k} value={k}>
                          {REMINDER_FREQUENCY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <label htmlFor="deal-automation-mode" className="dg-label mb-1.5">
                    Automation mode
                  </label>
                  <div className="relative">
                    <select
                      id="deal-automation-mode"
                      value={reminderConfig.mode}
                      disabled={!reminderConfig.enabled}
                      onChange={(e) =>
                        setReminderConfig((prev) => ({
                          ...prev,
                          mode: e.target.value as ReminderMode,
                        }))
                      }
                      className="dg-select"
                    >
                      {(Object.keys(REMINDER_MODE_LABELS) as ReminderMode[]).map((k) => (
                        <option key={k} value={k}>
                          {REMINDER_MODE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {reminderConfig.enabled && reminderConfig.mode === 'auto_email' && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-raised)]/60 p-4 space-y-4">
                  {!isPremium && (
                    <div className="p-3 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] text-[12px]">
                      Active DealGuard Pro trial or subscription required to send automatic email reminders.
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-[13px] font-medium text-[var(--text-primary)] block">
                        Also email the brand contact before the due date
                      </span>
                      <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                        The brand will get a polite payment reminder from DealGuard on your behalf. Replies go to you.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(reminderConfig.emailBrandContact)}
                      aria-label="Also email the brand contact before the due date"
                      onClick={() =>
                        setReminderConfig((prev) => ({
                          ...prev,
                          emailBrandContact: !prev.emailBrandContact,
                        }))
                      }
                      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] cursor-pointer ${
                        reminderConfig.emailBrandContact
                          ? 'bg-[var(--accent)]'
                          : 'bg-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                          reminderConfig.emailBrandContact ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {reminderConfig.emailBrandContact && (
                    <div className="pt-3 border-t border-[var(--border)] space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="deal-brand-contact-name" className="dg-label mb-1.5">
                            Brand contact name (optional)
                          </label>
                          <input
                            id="deal-brand-contact-name"
                            type="text"
                            maxLength={80}
                            placeholder="e.g. Maya Sharma / Accounts Payable"
                            value={reminderConfig.brandContactName || ''}
                            onChange={(e) =>
                              setReminderConfig((prev) => ({
                                ...prev,
                                brandContactName: e.target.value,
                              }))
                            }
                            className="dg-input"
                          />
                        </div>

                        <div>
                          <label htmlFor="deal-brand-contact-email" className="dg-label mb-1.5">
                            Brand contact email
                            <span className="text-[var(--danger-text)] ml-0.5" aria-hidden="true">*</span>
                          </label>
                          <input
                            id="deal-brand-contact-email"
                            type="email"
                            maxLength={254}
                            placeholder="e.g. finance@brand.com"
                            value={reminderConfig.brandContactEmail || ''}
                            onChange={(e) =>
                              setReminderConfig((prev) => ({
                                ...prev,
                                brandContactEmail: e.target.value,
                              }))
                            }
                            className="dg-input"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="deal-brand-reminder-note" className="dg-label mb-1.5">
                          Message to brand (optional)
                        </label>
                        <textarea
                          id="deal-brand-reminder-note"
                          rows={2}
                          maxLength={300}
                          placeholder="Optional note included in the reminder (e.g. Invoice #104 was sent on 1 Dec)."
                          value={reminderConfig.brandReminderNote || ''}
                          onChange={(e) =>
                            setReminderConfig((prev) => ({
                              ...prev,
                              brandReminderNote: e.target.value,
                            }))
                          }
                          className="dg-textarea text-[13px]"
                        />
                      </div>

                      <div className="space-y-2.5 pt-1">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            id="deal-brand-send-overdue"
                            type="checkbox"
                            checked={Boolean(reminderConfig.brandSendOverdue)}
                            onChange={(e) =>
                              setReminderConfig((prev) => ({
                                ...prev,
                                brandSendOverdue: e.target.checked,
                              }))
                            }
                            className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                          />
                          <span className="text-[13px] text-[var(--text-secondary)]">
                            Also send overdue reminders to the brand
                          </span>
                        </label>

                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            id="deal-brand-consent-confirmed"
                            type="checkbox"
                            checked={Boolean(reminderConfig.brandConsentConfirmed)}
                            onChange={(e) =>
                              setReminderConfig((prev) => ({
                                ...prev,
                                brandConsentConfirmed: e.target.checked,
                              }))
                            }
                            className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent)]"
                          />
                          <span className="text-[13px] text-[var(--text-primary)] font-medium">
                            I confirm I have permission to email this contact about this payment.
                            <span className="text-[var(--danger-text)] ml-0.5" aria-hidden="true">*</span>
                          </span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Section 5: Internal notes */}
            <section className="pt-6 border-t border-[var(--border)] space-y-2">
              <label htmlFor="deal-internal-notes" className="dg-label">
                Internal notes
              </label>
              <textarea
                id="deal-internal-notes"
                rows={3}
                placeholder="Key terms, contact person, or rate negotiation details..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="dg-textarea"
              />
            </section>
          </div>

          {/* Sticky Modal Footer */}
          <div className="shrink-0 px-6 sm:px-8 py-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="dg-btn dg-btn-secondary"
            >
              Cancel
            </button>
            <button
              id="save-deal-submit-btn"
              type="submit"
              disabled={saving || Boolean(successMessage)}
              className="dg-btn dg-btn-primary min-w-[110px]"
            >
              {saving
                ? 'Saving...'
                : successMessage
                ? dealToEdit
                  ? 'Updated!'
                  : 'Saved!'
                : dealToEdit
                ? 'Update deal'
                : 'Save deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
