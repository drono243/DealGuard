import React, { useState, useRef } from 'react';
import {
  FileCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  RotateCcw,
  FileSearch,
  ChevronDown,
  ChevronUp,
  Shield,
  CreditCard,
  Calendar,
  Layers,
  Copy,
  Check,
  Megaphone,
  Ban,
  FileWarning,
  FileUp,
  Trash2,
  PlusCircle,
  Info,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from '../../contexts/RouterContext';
import { supabase, isSupabaseReady } from '../../lib/supabase';
import type { ConfidenceLevel, ContractAnalysisResult } from '../../server/contractAnalyzer';
import type { ExtractedDealPrefill } from '../../types';

interface UploadedFileInfo {
  name: string;
  size: number;
  charCount: number;
  pageCount?: number;
  truncated?: boolean;
}

const SAMPLE_AGREEMENT = `INFLUENCER COLLABORATION AGREEMENT

This Agreement is entered into between GlowBotanics India Pvt Ltd ("Brand") and Creator ("Influencer").

1. DELIVERABLES & TIMELINE
- Influencer shall produce and publish two (2) Instagram Reels (60-90 seconds each) and three (3) Instagram Story frames with swipe-up/sticker link.
- First draft must be submitted for Brand approval by October 15, 2026.
- Approved content must be published on October 25, 2026 between 6:00 PM and 9:00 PM IST.
- Section 4 also mentions: Final content posting is scheduled for October 22, 2026.
- Influencer must keep the Reels active and pinned on their primary feed for a minimum of 90 days.
- Raw uncut footage of product application must be delivered via Google Drive within 48 hours of posting.

2. COMPENSATION & PAYMENT TERMS
- Total Fee: INR 45,000 (all inclusive).
- Payment shall be processed within 45 days after receipt of valid GST invoice (Net 45).
- Invoice may only be submitted after verified publication of all deliverables.
- No advance deposit is provided.

3. USAGE RIGHTS & ADVERTISING
- Influencer grants Brand non-exclusive rights to repost organic content on Brand's social media accounts for 90 days following publication date.
- Brand may whitelist Influencer's profile for Meta Partnership Ads and Spark Ads for a period of 60 days worldwide.
- Influencer shall grant Advertiser access in Meta Business Manager within 24 hours of request.
- Content must not be used on television or print media without separate written agreement.

4. EXCLUSIVITY
- For a period of 30 days prior to and 30 days following publication date, Influencer agrees not to promote, collaborate with, or feature competing organic or skincare brands in India.

5. REVISIONS
- Influencer shall accommodate up to two (2) rounds of reasonable revisions requested by Brand, provided feedback is shared within 72 hours of submission.
- Revisions requested beyond 2 rounds due to Brand changes shall be subject to mutual agreement.

6. TERMINATION
- Brand may terminate this Agreement at any time with 48 hours written notice. In the event of termination before posting, no fee or compensation shall be payable to Influencer regardless of production stage.
- Influencer must archive any draft materials upon written request.

7. CONTENT OWNERSHIP & DISCLOSURES
- Influencer retains copyright ownership of original footage, subject to the limited license granted herein.
- Influencer must strictly include #Ad, #Sponsored, and tag @GlowBotanics in caption as per ASCI guidelines.`;

export const TermsCheckerView: React.FC = () => {
  const { session } = useAuth();
  const { navigate } = useRouter();
  const [agreementText, setAgreementText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ContractAnalysisResult | null>(null);
  const [copiedQuestionIndex, setCopiedQuestionIndex] = useState<number | null>(null);
  const [expandedClauses, setExpandedClauses] = useState<Record<string, boolean>>({});

  // PDF upload and file processing states
  const [uploadedFile, setUploadedFile] = useState<UploadedFileInfo | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const MAX_CHARACTERS = 100000;
  const isOverLimit = agreementText.length > MAX_CHARACTERS;

  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const toggleClause = (key: string) => {
    setExpandedClauses((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }));
  };

  const handleCreateDealFromAnalysis = () => {
    if (!analysis) return;
    const rawAmount = analysis.snapshot.paymentAmount || analysis.payment.totalAmount || '';
    const numericMatch = rawAmount.replace(/,/g, '').match(/\d+(\.\d+)?/);
    const amountNum = numericMatch ? parseFloat(numericMatch[0]) : undefined;
    const currencyGuess =
      /USD|\$/i.test(rawAmount + ' ' + analysis.snapshot.paymentCurrency)
        ? 'USD'
        : /EUR|€/i.test(rawAmount + ' ' + analysis.snapshot.paymentCurrency)
        ? 'EUR'
        : /GBP|£/i.test(rawAmount + ' ' + analysis.snapshot.paymentCurrency)
        ? 'GBP'
        : 'INR';

    const usageType =
      analysis.usageRights.paidAdvertising === 'allowed' &&
      analysis.usageRights.brandAccountUsage !== 'Not specified'
        ? 'paid_and_organic'
        : analysis.usageRights.paidAdvertising === 'allowed' ||
          analysis.advertising.detected
        ? 'paid_ads'
        : analysis.usageRights.duration && analysis.usageRights.duration !== 'Not specified'
        ? 'organic'
        : 'none';

    const prefill: ExtractedDealPrefill = {
      brand_name:
        analysis.snapshot.brandName !== 'Not specified' ? analysis.snapshot.brandName : '',
      deal_amount: amountNum,
      currency: currencyGuess,
      deliverables:
        analysis.snapshot.deliverablesSummary !== 'Not specified'
          ? analysis.snapshot.deliverablesSummary
          : '',
      payment_status: 'pending',
      usage_type: usageType,
      notes: `Payment timing: ${analysis.payment.timing}. Usage duration: ${analysis.usageRights.duration}.${analysis.exclusivity.detected ? ` Exclusivity: ${analysis.exclusivity.category} (${analysis.exclusivity.duration}).` : ''}`,
      confidence: analysis.overallConfidence || 'medium',
      extractionNotes: 'Pre-filled from your Terms Checker analysis. Confirm exact due dates before saving.',
    };

    try {
      sessionStorage.setItem('dealguard_deal_prefill', JSON.stringify(prefill));
    } catch {
      // ignore storage errors
    }
    navigate('/app/deals');
  };

  const handleCopyQuestion = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedQuestionIndex(index);
    setTimeout(() => setCopiedQuestionIndex(null), 2000);
  };

  const processFile = async (file: File) => {
    if (!file) return;

    // 1. File size check (Max 20MB)
    const MAX_SIZE = 20 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setError('File size exceeds 20MB limit. Please upload a smaller contract document.');
      return;
    }

    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    const isText =
      file.name.toLowerCase().endsWith('.txt') ||
      file.name.toLowerCase().endsWith('.md') ||
      file.type === 'text/plain';

    if (!isPdf && !isText) {
      setError('Unsupported file type. Please upload a PDF contract (.pdf) or text file (.txt, .md).');
      return;
    }

    // 2. Direct text / markdown reading
    if (isText) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          setAgreementText(content);
          setUploadedFile({
            name: file.name,
            size: file.size,
            charCount: content.length,
            pageCount: 1,
          });
          setError(null);
        }
      };
      reader.onerror = () => {
        setError('Failed to read text file. Please try pasting the contract text directly.');
      };
      reader.readAsText(file);
      return;
    }

    // 3. Process and extract text from PDF document
    try {
      setExtractingPdf(true);
      setError(null);

      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      let token = session?.access_token;
      if (isSupabaseReady()) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.access_token) {
            token = data.session.access_token;
          }
        } catch {}
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/deals/extract-pdf', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileData: base64Data,
          fileName: file.name,
          fileSize: file.size,
        }),
      });

      // Safely check Content-Type before parsing JSON
      const contentType = res.headers.get('content-type') || '';
      let data: any = null;

      if (contentType.toLowerCase().includes('application/json')) {
        try {
          data = await res.json();
        } catch (jsonErr) {
          console.warn('[DealGuard] Failed to parse JSON response body:', jsonErr);
        }
      } else {
        const rawText = await res.text().catch(() => '');
        console.warn('[DealGuard] Server returned non-JSON response:', res.status, rawText.slice(0, 100));
      }

      if (!res.ok) {
        let userMessage = data?.error;
        if (!userMessage) {
          if (res.status === 413) {
            userMessage = 'PDF file is too large. Maximum supported file size is 20MB.';
          } else if (res.status === 400) {
            userMessage = 'Unable to read this PDF. Please upload a valid PDF contract.';
          } else if (res.status === 401) {
            userMessage = 'Authentication required. Please log in to upload documents.';
          } else if (res.status === 502 || res.status === 503 || res.status === 504) {
            userMessage = 'PDF extraction failed. Please try again.';
          } else {
            userMessage = 'Unable to read this PDF. Please upload a valid PDF contract.';
          }
        }
        throw new Error(userMessage);
      }

      if (!data || typeof data.text !== 'string') {
        throw new Error('Unable to read this PDF. Please upload a valid PDF contract.');
      }

      setAgreementText(data.text);
      setUploadedFile({
        name: file.name,
        size: file.size,
        charCount: data.charCount || data.text.length,
        pageCount: data.pageCount || 1,
        truncated: Boolean(data.truncated),
      });

      if (data.truncated) {
        setError('Notice: Document exceeded 100,000 characters and was truncated to the maximum limit.');
      }
    } catch (err: any) {
      console.error('[DealGuard] PDF upload error:', err);
      let message = err?.message || 'Failed to read PDF. Please check the file or paste the text directly.';
      if (
        message.includes('Unexpected token') ||
        message.includes('JSON') ||
        message.includes('FUNCTION_INVOCATION_FAILED') ||
        message.includes('Internal Server Error') ||
        message.includes('SyntaxError')
      ) {
        message = 'Unable to read this PDF. Please upload a valid PDF contract.';
      }
      setError(message);
    } finally {
      setExtractingPdf(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const removeUploadedFile = () => {
    setUploadedFile(null);
    setAgreementText('');
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = async () => {
    const trimmed = agreementText.trim();
    if (!trimmed) {
      setError('Paste your agreement or deal terms first.');
      return;
    }

    if (agreementText.length > MAX_CHARACTERS) {
      setError('Your contract is too long. Please keep it under 100,000 characters.');
      return;
    }

    if (trimmed.length < 20) {
      setError('Please provide more agreement text so DealGuard can accurately analyze the terms.');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      let accessToken = session?.access_token || null;

      if (isSupabaseReady()) {
        try {
          const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
          if (!sessionErr && sessionData?.session?.access_token) {
            accessToken = sessionData.session.access_token;
            const expiresAt = sessionData.session.expires_at;
            const nowSec = Math.floor(Date.now() / 1000);
            if (expiresAt && expiresAt - nowSec < 60) {
              const { data: refreshData, error: refreshErr } = await supabase.auth.refreshSession();
              if (!refreshErr && refreshData?.session?.access_token) {
                accessToken = refreshData.session.access_token;
              }
            }
          } else {
            const { data: refreshData, error: refreshErr } = await supabase.auth.refreshSession();
            if (!refreshErr && refreshData?.session?.access_token) {
              accessToken = refreshData.session.access_token;
            }
          }
        } catch (authErr) {
          console.error('[DealGuard] Session token retrieval error:', authErr);
        }
      }

      if (!accessToken) {
        setError('Your login session has expired. Please log in again.');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/deals/analyze-terms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ text: trimmed }),
      });

      if (res.status === 401) {
        setError('Your login session has expired. Please log in again.');
        setLoading(false);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to analyze agreement.');
      }

      setAnalysis(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      console.error('[DealGuard] Analysis error:', err);
      setError(err?.message || 'Unable to analyze contract at this time. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderIndicatorBadge = (indicator?: 'clear' | 'review' | 'clarify') => {
    if (indicator === 'clear') {
      return (
        <span className="dg-badge dg-badge-success">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Clear</span>
        </span>
      );
    }
    if (indicator === 'review') {
      return (
        <span className="dg-badge dg-badge-warning">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Review</span>
        </span>
      );
    }
    return (
      <span className="dg-badge dg-badge-danger">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>Important to clarify</span>
      </span>
    );
  };

  const renderConfidencePill = (confidence?: ConfidenceLevel, reason?: string) => {
    const level: ConfidenceLevel = confidence || 'medium';
    const badgeClass =
      level === 'high'
        ? 'dg-badge dg-badge-success'
        : level === 'medium'
        ? 'dg-badge dg-badge-warning'
        : 'dg-badge dg-badge-neutral';
    const label =
      level === 'high'
        ? 'High confidence'
        : level === 'medium'
        ? 'Medium confidence'
        : 'Low confidence';

    return (
      <span title={reason || `AI extraction confidence: ${level}`} className={badgeClass}>
        {label}
      </span>
    );
  };

  const renderExcerpt = (key: string, excerpt?: string) => {
    if (!excerpt || excerpt.trim() === '' || excerpt === 'Not specified') return null;
    const isExpanded = expandedClauses[key] ?? true;

    return (
      <div className="mt-3 pt-2.5 border-t border-[var(--border)]">
        <button
          type="button"
          onClick={() => toggleClause(key)}
          className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <span>{isExpanded ? 'Hide original contract clause' : 'Show original contract clause'}</span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {isExpanded && (
          <div className="mt-2 p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-[13px] text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
            <span className="block text-[12px] font-medium text-[var(--text-muted)] mb-1">
              Original clause excerpt
            </span>
            "{excerpt.trim()}"
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
              Contract & terms checker
            </h1>
            <span className="dg-badge dg-badge-neutral">Creator suite</span>
          </div>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1">
            Understand the important parts of a brand deal before you accept it.
          </p>
        </div>

        {analysis && (
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleCreateDealFromAnalysis}
              className="dg-btn dg-btn-sm dg-btn-primary"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Deal from Checked Terms</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAnalysis(null);
                setError(null);
                setUploadedFile(null);
                setAgreementText('');
              }}
              className="dg-btn dg-btn-sm dg-btn-secondary"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Check another agreement</span>
            </button>
          </div>
        )}
      </div>

      {/* Input Section */}
      {!analysis && (
        <div className="dg-card p-5 sm:p-6 space-y-6">
          {/* Upload Contract PDF Section */}
          <div className="space-y-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[var(--accent)]" />
                <span>Upload contract PDF</span>
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                Upload a PDF contract to automatically check its scope, payment terms, usage rights, deliverables, deadlines, exclusivity, cancellation terms, and other important deal conditions.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf"
              onChange={handleFileUpload}
              className="hidden"
              id="contract-file-upload"
            />

            {!uploadedFile && !extractingPdf && (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-all duration-150 ${
                  isDragging
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--bg-surface-raised)]/50 hover:bg-[var(--bg-surface-raised)]'
                }`}
              >
                <div className="flex flex-col items-center justify-center space-y-2.5">
                  <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent)]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[14px] font-medium text-[var(--text-primary)]">
                      Drag &amp; drop your contract PDF here, or{' '}
                      <span className="text-[var(--accent)] underline underline-offset-2">browse files</span>
                    </span>
                    <p className="text-[12px] text-[var(--text-muted)] mt-1">
                      Accepts PDF documents, TXT, or Markdown up to 20MB
                    </p>
                  </div>
                </div>
              </div>
            )}

            {extractingPdf && (
              <div className="border border-[var(--border)] rounded-xl p-6 bg-[var(--bg-surface-raised)] text-center space-y-3">
                <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto" />
                <div className="space-y-1">
                  <p className="text-[14px] font-medium text-[var(--text-primary)]">Extracting contract text...</p>
                  <p className="text-[12px] text-[var(--text-muted)]">Reading clauses, scope details, and payment conditions from PDF</p>
                </div>
              </div>
            )}

            {uploadedFile && !extractingPdf && (
              <div className="rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--success-border)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] flex items-center justify-center text-[var(--success-text)] shrink-0 mt-0.5">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-medium text-[var(--text-primary)]">{uploadedFile.name}</span>
                      <span className="dg-badge dg-badge-success">Extracted</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[12px] text-[var(--text-muted)] tabular-nums flex-wrap">
                      <span>{formatFileSize(uploadedFile.size)}</span>
                      {uploadedFile.pageCount && uploadedFile.pageCount > 0 && (
                        <>
                          <span>·</span>
                          <span>{uploadedFile.pageCount} page{uploadedFile.pageCount > 1 ? 's' : ''}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>{uploadedFile.charCount.toLocaleString()} characters</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="dg-btn dg-btn-sm dg-btn-secondary"
                  >
                    Replace file
                  </button>
                  <button
                    type="button"
                    onClick={removeUploadedFile}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors"
                    title="Remove file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="relative my-2 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border)]" />
            </div>
            <span className="relative px-3 bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--text-muted)]">
              {uploadedFile ? 'Extracted contract text' : 'Or paste contract directly'}
            </span>
          </div>

          {/* Textarea Section */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label htmlFor="contract-textarea" className="dg-label flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>Agreement clauses &amp; conditions</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setUploadedFile(null);
                  setAgreementText(SAMPLE_AGREEMENT);
                }}
                className="text-[13px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] underline underline-offset-4 cursor-pointer self-start sm:self-auto"
              >
                Load sample agreement
              </button>
            </div>

            <div>
              <textarea
                id="contract-textarea"
                rows={10}
                value={agreementText}
                onChange={(e) => {
                  setAgreementText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste contract clauses, payment terms, usage rights, deliverables, exclusivity, or cancellation provisions..."
                className="dg-textarea leading-relaxed resize-y"
              />

              <div className="flex items-center justify-between mt-2 px-0.5 text-[12px] tabular-nums">
                <span className="text-[var(--text-muted)]">
                  {uploadedFile ? 'Extracted from PDF · Editable' : 'Direct input · Secure session processing'}
                </span>
                <span className={isOverLimit ? 'text-[var(--danger-text)] font-semibold' : 'text-[var(--text-muted)]'}>
                  {agreementText.length.toLocaleString()} / 100,000 characters
                </span>
              </div>
            </div>
          </div>

          {isOverLimit && (
            <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">
                Your contract is too long. Please keep it under 100,000 characters.
              </div>
            </div>
          )}

          {error && !isOverLimit && (
            <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[13px] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{error}</div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
            <p className="text-[12px] text-[var(--text-muted)]">
              No legal advice provided. DealGuard extracts and organizes deal terms.
            </p>

            <button
              type="button"
              id="check-terms-btn"
              onClick={handleAnalyze}
              disabled={loading || isOverLimit || !agreementText.trim()}
              className="dg-btn dg-btn-primary self-end sm:self-auto"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Checking Terms...</span>
                </>
              ) : (
                <>
                  <FileSearch className="w-4 h-4" />
                  <span>Check Terms</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Analysis Results View */}
      {analysis && (
        <div className="space-y-6">
          {/* Top Status, Overall Confidence & Legend Bar */}
          <div className="dg-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center flex-wrap gap-2.5 text-[13px] text-[var(--text-primary)]">
                <FileCheck className="w-4 h-4 text-[var(--success-text)]" />
                <span className="font-semibold">Clause summary ready</span>
                {renderConfidencePill(analysis.overallConfidence)}
                <span className="text-[var(--text-muted)] tabular-nums">
                  {new Date(analysis.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-3 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success-text)]" /> Clear
                </span>
                <span className="inline-flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 text-[var(--warning-text)]" /> Review
                </span>
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--danger-text)]" /> Important to clarify
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] flex items-start gap-2.5 text-[12px] text-[var(--text-secondary)] leading-relaxed">
              <Info className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>
                {analysis.limitationsNotice ||
                  'AI term extraction is informational only and is not legal advice. Compare each summary against the original clause excerpt and consult a legal professional for material contracts.'}
              </span>
            </div>
          </div>

          {/* Deal Snapshot Card Grid */}
          <div className="dg-card p-5 sm:p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--accent)]" />
              <span>Deal snapshot</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                <span className="text-[12px] font-medium text-[var(--text-muted)] block">Brand / company</span>
                <span className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 block truncate">
                  {analysis.snapshot.brandName}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                <span className="text-[12px] font-medium text-[var(--text-muted)] block">Payment</span>
                <span className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 block truncate tabular-nums">
                  {analysis.snapshot.paymentAmount}
                </span>
                <span className="text-[12px] text-[var(--text-secondary)] block truncate mt-0.5">
                  {analysis.snapshot.paymentTiming}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                <span className="text-[12px] font-medium text-[var(--text-muted)] block">Deliverables</span>
                <span className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 block truncate">
                  {analysis.snapshot.deliverablesSummary}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                <span className="text-[12px] font-medium text-[var(--text-muted)] block">Deadlines</span>
                <span className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 block truncate tabular-nums">
                  {analysis.snapshot.deadlinesSummary}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)]">
                <span className="text-[12px] font-medium text-[var(--text-muted)] block">Campaign duration</span>
                <span className="text-[14px] font-semibold text-[var(--text-primary)] mt-1 block truncate tabular-nums">
                  {analysis.snapshot.campaignDuration}
                </span>
              </div>
            </div>
          </div>

          {/* Things to Clarify */}
          {analysis.clarifications && analysis.clarifications.length > 0 && (
            <div className="dg-card border-[var(--warning-border)] bg-[var(--warning-bg)]/35 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] flex items-center justify-center text-[var(--warning-text)]">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">Things to clarify</h3>
                    <p className="text-[13px] text-[var(--text-secondary)]">
                      Specific points to ask the brand before signing or accepting the campaign.
                    </p>
                  </div>
                </div>

                <span className="dg-badge dg-badge-warning tabular-nums">
                  {analysis.clarifications.length} items
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {analysis.clarifications.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {item.topic}
                        </h4>
                        {renderIndicatorBadge(item.indicator)}
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                        {item.explanation}
                      </p>
                    </div>

                    {item.recommendedQuestion && (
                      <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <span className="text-[12px] text-[var(--text-muted)] italic truncate">
                          "{item.recommendedQuestion}"
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyQuestion(item.recommendedQuestion, idx)}
                          title="Copy question to clipboard"
                          className="shrink-0 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors"
                        >
                          {copiedQuestionIndex === idx ? (
                            <Check className="w-3.5 h-3.5 text-[var(--success-text)]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Two-Column Detail Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Deliverables */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Deliverables</span>
                </h3>
                {analysis.deliverablesUnclear ? renderIndicatorBadge('clarify') : renderIndicatorBadge('clear')}
              </div>

              {analysis.deliverablesUnclear || analysis.deliverables.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px] text-[var(--text-secondary)]">
                  The agreement does not clearly specify the deliverables.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {analysis.deliverables.map((del, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px]">
                      <span className="font-semibold text-[var(--text-primary)] block">{del.item}</span>
                      {del.conditions && del.conditions.length > 0 && (
                        <ul className="mt-1.5 space-y-1 list-disc list-inside text-[var(--text-secondary)] text-[12px]">
                          {del.conditions.map((cond, cIdx) => (
                            <li key={cIdx}>{cond}</li>
                          ))}
                        </ul>
                      )}
                      {renderExcerpt(`del_${idx}`, del.clauseExcerpt)}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Terms */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Payment terms</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.payment.confidence, analysis.payment.confidenceReason)}
                  {renderIndicatorBadge(analysis.payment.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-3 text-[13px]">
                <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[var(--border)]">
                  <div>
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">Total payment</span>
                    <p className="font-semibold text-[var(--text-primary)] mt-0.5 tabular-nums">
                      {analysis.payment.totalAmount} ({analysis.payment.currency})
                    </p>
                  </div>
                  <div>
                    <span className="text-[12px] font-medium text-[var(--text-muted)] block">Payment timing</span>
                    <p className="font-semibold text-[var(--text-primary)] mt-0.5">{analysis.payment.timing}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Advance / deposit:</span>{' '}
                    <span className="text-[var(--text-primary)] font-medium">{analysis.payment.advanceDeposit}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Net terms:</span>{' '}
                    <span className="text-[var(--text-primary)] font-medium">{analysis.payment.netTerms}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Payment method:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.payment.method}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Late payment terms:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.payment.latePaymentTerms}</span>
                  </div>
                </div>

                {analysis.payment.conditionsBeforePayment && analysis.payment.conditionsBeforePayment.length > 0 && (
                  <div className="pt-2.5 border-t border-[var(--border)]">
                    <span className="text-[12px] font-medium text-[var(--text-secondary)] block mb-1">Required before payment:</span>
                    <ul className="list-disc list-inside text-[var(--text-secondary)] text-[12px] space-y-0.5">
                      {analysis.payment.conditionsBeforePayment.map((cond, idx) => (
                        <li key={idx}>{cond}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {renderExcerpt('payment', analysis.payment.clauseExcerpt)}
              </div>
            </div>

            {/* Deadlines */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Deadlines</span>
                </h3>
                {analysis.hasDeadlineConflicts ? renderIndicatorBadge('clarify') : renderIndicatorBadge('clear')}
              </div>

              {analysis.hasDeadlineConflicts && (
                <div className="p-3.5 rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[13px] text-[var(--warning-text)] flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Potential date conflict detected</span>
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      The agreement references conflicting dates or milestone schedules. Confirm the exact schedule with the brand.
                    </span>
                  </div>
                </div>
              )}

              {analysis.deadlines && analysis.deadlines.length > 0 ? (
                <div className="space-y-2.5">
                  {analysis.deadlines.map((dl, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px] flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">{dl.milestone}</span>
                        <span className="text-[var(--text-secondary)] font-medium tabular-nums">{dl.date}</span>
                      </div>
                      {dl.conflicts && (
                        <span className="text-[12px] text-[var(--warning-text)] inline-flex items-center gap-1.5 mt-0.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{dl.conflicts}</span>
                        </span>
                      )}
                      {renderExcerpt(`dl_${idx}`, dl.clauseExcerpt)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[var(--text-muted)]">No specific deadlines identified in the text.</p>
              )}
            </div>

            {/* Usage Rights */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Usage rights</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.usageRights.confidence, analysis.usageRights.confidenceReason)}
                  {renderIndicatorBadge(analysis.usageRights.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                {analysis.usageRights.isPerpetual && (
                  <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[12px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Perpetual usage rights</strong>: The brand seeks rights in perpetuity without an expiration date.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Usage duration:</span>{' '}
                    <span className="text-[var(--text-primary)] font-semibold">{analysis.usageRights.duration}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Paid advertising:</span>{' '}
                    <span className="text-[var(--text-primary)] font-medium capitalize">{analysis.usageRights.paidAdvertising.replace('_', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Territory:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.usageRights.territory}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Brand account:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.usageRights.brandAccountUsage}</span>
                  </div>
                </div>

                {analysis.usageRights.platforms && analysis.usageRights.platforms.length > 0 && (
                  <div>
                    <span className="text-[12px] text-[var(--text-muted)] block mb-1.5">Permitted platforms:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.usageRights.platforms.map((plat, idx) => (
                        <span key={idx} className="dg-badge dg-badge-neutral">
                          {plat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[13px] text-[var(--text-secondary)] pt-1 leading-relaxed">{analysis.usageRights.details}</p>
                {renderExcerpt('usage', analysis.usageRights.clauseExcerpt)}
              </div>
            </div>

            {/* Exclusivity */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Ban className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Exclusivity</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.exclusivity.confidence, analysis.exclusivity.confidenceReason)}
                  {renderIndicatorBadge(analysis.exclusivity.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                {analysis.exclusivity.detected ? (
                  <>
                    <div className="p-2.5 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] text-[12px] flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <strong>Exclusivity detected</strong>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[12px] pt-1">
                      <div>
                        <span className="text-[var(--text-muted)]">Restricted category:</span>{' '}
                        <span className="text-[var(--text-primary)] font-semibold">{analysis.exclusivity.category}</span>
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">Duration:</span>{' '}
                        <span className="text-[var(--text-primary)] font-medium">{analysis.exclusivity.duration}</span>
                      </div>
                    </div>

                    {analysis.exclusivity.restrictedCompetitors && analysis.exclusivity.restrictedCompetitors.length > 0 && (
                      <div className="pt-1">
                        <span className="text-[12px] text-[var(--text-muted)] block mb-1.5">Competitor scope:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.exclusivity.restrictedCompetitors.map((comp, idx) => (
                            <span key={idx} className="dg-badge dg-badge-neutral">
                              {comp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-[13px] text-[var(--text-secondary)] pt-1">{analysis.exclusivity.details}</p>
                  </>
                ) : (
                  <p className="text-[13px] text-[var(--text-muted)]">No exclusivity clause found in the agreement.</p>
                )}

                {renderExcerpt('exclusivity', analysis.exclusivity.clauseExcerpt)}
              </div>
            </div>

            {/* Revisions */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Revisions</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.revisions.confidence, analysis.revisions.confidenceReason)}
                  {renderIndicatorBadge(analysis.revisions.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                {analysis.revisions.isUnlimited && (
                  <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[12px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Unlimited revisions mentioned</strong>: May lead to endless feedback loops without additional compensation.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Included rounds:</span>{' '}
                    <span className="text-[var(--text-primary)] font-semibold">{analysis.revisions.includedRevisions}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Turnaround:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.revisions.revisionTurnaround}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Feedback by:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.revisions.requestedBy}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Additional edits:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.revisions.additionalCharges}</span>
                  </div>
                </div>

                <p className="text-[13px] text-[var(--text-secondary)] pt-1">{analysis.revisions.details}</p>
                {renderExcerpt('revisions', analysis.revisions.clauseExcerpt)}
              </div>
            </div>

            {/* Cancellation / Termination */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Cancellation &amp; termination</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.cancellation.confidence, analysis.cancellation.confidenceReason)}
                  {renderIndicatorBadge(analysis.cancellation.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                {analysis.cancellation.unpaidWorkRisk && (
                  <div className="p-3 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[12px] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Unpaid work risk</strong>: Brand can cancel without paying for work already completed. Consider clarifying a kill fee.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Brand rights:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.cancellation.brandCancellationRights}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Creator rights:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.cancellation.creatorCancellationRights}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Kill fee:</span>{' '}
                    <span className="text-[var(--text-primary)] font-semibold">{analysis.cancellation.killFee}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Refund obligations:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.cancellation.refundObligations}</span>
                  </div>
                </div>

                <p className="text-[13px] text-[var(--text-secondary)] pt-1">{analysis.cancellation.details}</p>
                {renderExcerpt('cancellation', analysis.cancellation.clauseExcerpt)}
              </div>
            </div>

            {/* Content Ownership */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Content ownership</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.ownership.confidence, analysis.ownership.confidenceReason)}
                  {renderIndicatorBadge(analysis.ownership.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                {analysis.ownership.licenseType === 'unclear' && (
                  <div className="p-2.5 rounded-lg bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] text-[12px] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <strong>Ownership terms are unclear</strong>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">IP ownership:</span>{' '}
                    <span className="text-[var(--text-primary)] font-semibold">{analysis.ownership.ownershipType}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">License type:</span>{' '}
                    <span className="text-[var(--text-secondary)] capitalize">{analysis.ownership.licenseType.replace(/_/g, ' ')}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Modification rights:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.ownership.modificationRights}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Sublicensing:</span>{' '}
                    <span className="text-[var(--text-secondary)]">{analysis.ownership.sublicenseRights}</span>
                  </div>
                </div>

                <p className="text-[13px] text-[var(--text-secondary)] pt-1">{analysis.ownership.details}</p>
                {renderExcerpt('ownership', analysis.ownership.clauseExcerpt)}
              </div>
            </div>

            {/* Advertising / Whitelisting */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Advertising / whitelisting</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.advertising.confidence, analysis.advertising.confidenceReason)}
                  {renderIndicatorBadge(analysis.advertising.indicator)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] space-y-2.5 text-[13px]">
                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--text-muted)]">Whitelisting detected:</span>{' '}
                    <span className="text-[var(--text-primary)] font-semibold">{analysis.advertising.detected ? 'Yes' : 'No'}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Ad duration:</span>{' '}
                    <span className="text-[var(--text-primary)] font-medium">{analysis.advertising.duration}</span>
                  </div>
                </div>

                {analysis.advertising.adPlatforms && analysis.advertising.adPlatforms.length > 0 && (
                  <div>
                    <span className="text-[12px] text-[var(--text-muted)] block mb-1.5">Ad platforms:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.advertising.adPlatforms.map((plat, idx) => (
                        <span key={idx} className="dg-badge dg-badge-neutral">
                          {plat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[13px] text-[var(--text-secondary)]">{analysis.advertising.details}</p>
                {renderExcerpt('advertising', analysis.advertising.clauseExcerpt)}
              </div>
            </div>

            {/* Important Clauses */}
            <div className="dg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Important clauses</span>
                </h3>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">{analysis.importantClauses.length} detected</span>
              </div>

              {analysis.importantClauses && analysis.importantClauses.length > 0 ? (
                <div className="space-y-2.5">
                  {analysis.importantClauses.map((clause, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-[13px] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{clause.title}</span>
                        {renderIndicatorBadge(clause.indicator)}
                      </div>
                      <p className="text-[var(--text-secondary)] text-[12px] leading-relaxed">{clause.summary}</p>
                      {renderExcerpt(`clause_${idx}`, clause.clauseExcerpt)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[var(--text-muted)]">No additional special obligations identified.</p>
              )}
            </div>
          </div>

          {/* Non-intrusive Disclaimer */}
          <div className="p-4 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border)] text-center text-[12px] text-[var(--text-muted)] leading-relaxed">
            <p>
              <strong className="text-[var(--text-secondary)] font-semibold">Disclaimer:</strong> DealGuard helps summarize and organize deal terms. It does not provide legal advice. For important or unclear agreements, consider consulting a qualified legal professional.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
