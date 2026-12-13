import React, { useState, useRef } from 'react';
import {
  FileCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Upload,
  ArrowRight,
  FileText,
  RotateCcw,
  Sparkles,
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
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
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
      if (isSupabaseConfigured) {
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
        // Handle non-JSON responses safely (e.g. gateway timeout or proxy error text/html)
        const rawText = await res.text().catch(() => '');
        console.warn('[DealGuard] Server returned non-JSON response:', res.status, rawText.slice(0, 100));
      }

      // Check response status code before treating response as successful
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
      // Clean and sanitize error message so internals or stack traces are never displayed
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

      // Resolve fresh, authenticated access token from Supabase
      let accessToken = session?.access_token || null;

      if (isSupabaseConfigured) {
        try {
          const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
          if (!sessionErr && sessionData?.session?.access_token) {
            accessToken = sessionData.session.access_token;
            // Proactively refresh if token expires within 60 seconds
            const expiresAt = sessionData.session.expires_at;
            const nowSec = Math.floor(Date.now() / 1000);
            if (expiresAt && expiresAt - nowSec < 60) {
              const { data: refreshData, error: refreshErr } = await supabase.auth.refreshSession();
              if (!refreshErr && refreshData?.session?.access_token) {
                accessToken = refreshData.session.access_token;
              }
            }
          } else {
            // Attempt explicit refresh if session is not active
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
      // Scroll smoothly to results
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>Clear</span>
        </span>
      );
    }
    if (indicator === 'review') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>Review</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>Important to clarify</span>
      </span>
    );
  };

  const renderConfidencePill = (confidence?: ConfidenceLevel, reason?: string) => {
    const level: ConfidenceLevel = confidence || 'medium';
    const styles: Record<ConfidenceLevel, string> = {
      high: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
      medium: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
      low: 'bg-zinc-800 text-zinc-300 border-white/[0.1]',
    };
    return (
      <span
        title={reason || `AI extraction confidence: ${level}`}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase border ${styles[level]}`}
      >
        <span>{level} confidence</span>
      </span>
    );
  };

  const renderExcerpt = (key: string, excerpt?: string) => {
    if (!excerpt || excerpt.trim() === '' || excerpt === 'Not specified') return null;
    const isExpanded = expandedClauses[key] ?? true;

    return (
      <div className="mt-3 pt-2.5 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => toggleClause(key)}
          className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
        >
          <span>{isExpanded ? 'Hide original contract clause' : 'Show original contract clause'}</span>
          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
        {isExpanded && (
          <div className="mt-2 p-2.5 rounded bg-zinc-950/80 border border-white/[0.08] text-xs font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              Original Clause Excerpt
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
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
              Contract & Terms Checker
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 border border-white/[0.08]">
              Creator Suite
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Understand the important parts of a brand deal before you accept it.
          </p>
        </div>

        {analysis && (
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleCreateDealFromAnalysis}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-zinc-900 border border-white/[0.1] hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Check another agreement</span>
            </button>
          </div>
        )}
      </div>

      {/* Input Section (shown when no results or user wants to re-check) */}
      {!analysis && (
        <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-6">
          {/* Upload Contract PDF Section */}
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileUp className="w-4 h-4 text-emerald-400" />
                <span>Upload Contract PDF</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Upload a PDF contract to automatically check its scope, payment terms, usage rights, deliverables, deadlines, exclusivity, cancellation terms, and other important deal conditions.
              </p>
            </div>

            {/* Hidden file input supporting PDF, TXT, MD */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,application/pdf"
              onChange={handleFileUpload}
              className="hidden"
              id="contract-file-upload"
            />

            {/* Drag & drop upload area or uploaded file card */}
            {!uploadedFile && !extractingPdf && (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-500/10 scale-[1.005]'
                    : 'border-white/[0.12] hover:border-zinc-400 bg-zinc-950/40 hover:bg-zinc-950/70'
                }`}
              >
                <div className="flex flex-col items-center justify-center space-y-2.5">
                  <div className="w-10 h-10 rounded-full bg-zinc-800/80 border border-white/[0.08] flex items-center justify-center text-zinc-300">
                    <Upload className="w-5 h-5 text-zinc-300" />
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm font-medium text-zinc-200">
                      Drag & drop your contract PDF here, or <span className="text-emerald-400 underline underline-offset-2">browse files</span>
                    </span>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Accepts PDF documents, TXT, or Markdown up to 20MB
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Extraction progress indicator */}
            {extractingPdf && (
              <div className="border border-white/[0.1] rounded-xl p-6 bg-zinc-950/60 text-center space-y-3">
                <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-medium text-zinc-200">Extracting contract text...</p>
                  <p className="text-[11px] text-zinc-500">Reading clauses, scope details, and payment conditions from PDF</p>
                </div>
              </div>
            )}

            {/* Uploaded file preview card */}
            {uploadedFile && !extractingPdf && (
              <div className="rounded-xl bg-zinc-950/80 border border-emerald-500/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0 mt-0.5">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-medium text-white">{uploadedFile.name}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        ✓ Extracted
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 font-mono flex-wrap">
                      <span>{formatFileSize(uploadedFile.size)}</span>
                      {uploadedFile.pageCount && uploadedFile.pageCount > 0 && (
                        <>
                          <span>•</span>
                          <span>{uploadedFile.pageCount} page{uploadedFile.pageCount > 1 ? 's' : ''}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{uploadedFile.charCount.toLocaleString()} characters</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] transition-colors"
                  >
                    Replace file
                  </button>
                  <button
                    type="button"
                    onClick={removeUploadedFile}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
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
              <div className="w-full border-t border-white/[0.06]" />
            </div>
            <span className="relative px-3 bg-[#0e1017] text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
              {uploadedFile ? 'Extracted Contract Text' : 'Or Paste Contract Directly'}
            </span>
          </div>

          {/* Textarea Section */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label htmlFor="contract-textarea" className="text-xs font-medium text-zinc-300 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-zinc-400" />
                <span>Agreement Clauses & Conditions</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setUploadedFile(null);
                  setAgreementText(SAMPLE_AGREEMENT);
                }}
                className="text-xs text-zinc-400 hover:text-zinc-200 underline decoration-zinc-600 underline-offset-4 cursor-pointer self-start sm:self-auto"
              >
                Load sample agreement
              </button>
            </div>

            <div className="relative">
              <textarea
                id="contract-textarea"
                rows={10}
                value={agreementText}
                onChange={(e) => {
                  setAgreementText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste contract clauses, payment terms, usage rights, deliverables, exclusivity, or cancellation provisions..."
                className="w-full px-4 py-3 rounded-lg bg-zinc-950/80 border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:border-zinc-400 focus:outline-none text-xs sm:text-sm font-mono leading-relaxed resize-y"
              />

              <div className="flex items-center justify-between mt-2 px-1 text-[11px] font-mono">
                <span className="text-zinc-500">
                  {uploadedFile ? 'Extracted from PDF • Editable' : 'Direct input • Secure session processing'}
                </span>
                <span className={isOverLimit ? 'text-rose-400 font-semibold' : 'text-zinc-500'}>
                  {agreementText.length.toLocaleString()} / 100,000 characters
                </span>
              </div>
            </div>
          </div>

          {/* Over-limit inline validation message */}
          {isOverLimit && (
            <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="flex-1">
                <span className="font-medium">Your contract is too long. Please keep it under 100,000 characters.</span>
              </div>
            </div>
          )}

          {/* Validation / Error Banner */}
          {error && !isOverLimit && (
            <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <div className="flex-1">
                <span className="font-medium">{error}</span>
              </div>
            </div>
          )}

          {/* Action CTA */}
          <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
            <p className="text-xs text-zinc-500">
              No legal advice provided. DealGuard extracts and organizes deal terms.
            </p>

            <button
              type="button"
              id="check-terms-btn"
              onClick={handleAnalyze}
              disabled={loading || isOverLimit || !agreementText.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white text-xs sm:text-sm font-semibold transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
                  <span>Checking Terms...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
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
          <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-4 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center flex-wrap gap-2 text-zinc-300">
                <FileCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-medium">Clause Summary Ready</span>
                <span className="text-zinc-500">•</span>
                {renderConfidencePill(analysis.overallConfidence)}
                <span className="text-zinc-500 font-mono">
                  {new Date(analysis.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Clear
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Review
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-400" /> Important to clarify
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-zinc-950/70 border border-white/[0.06] flex items-start gap-2 text-[11px] text-zinc-400 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
              <span>
                {analysis.limitationsNotice ||
                  'AI term extraction is informational only and is not legal advice. Compare each summary against the original clause excerpt and consult a legal professional for material contracts.'}
              </span>
            </div>
          </div>

          {/* 4. Deal Snapshot Card Grid */}
          <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-zinc-400" />
              <span>Deal Snapshot</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
                <span className="text-[11px] font-mono text-zinc-400 block uppercase tracking-wider">Brand / Company</span>
                <span className="text-sm font-semibold text-zinc-100 mt-1 block truncate">
                  {analysis.snapshot.brandName}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
                <span className="text-[11px] font-mono text-zinc-400 block uppercase tracking-wider">Payment</span>
                <span className="text-sm font-semibold text-zinc-100 mt-1 block truncate">
                  {analysis.snapshot.paymentAmount}
                </span>
                <span className="text-[10px] text-zinc-400 block truncate mt-0.5">
                  {analysis.snapshot.paymentTiming}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
                <span className="text-[11px] font-mono text-zinc-400 block uppercase tracking-wider">Deliverables</span>
                <span className="text-sm font-semibold text-zinc-100 mt-1 block truncate">
                  {analysis.snapshot.deliverablesSummary}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
                <span className="text-[11px] font-mono text-zinc-400 block uppercase tracking-wider">Deadlines</span>
                <span className="text-sm font-semibold text-zinc-100 mt-1 block truncate">
                  {analysis.snapshot.deadlinesSummary}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06]">
                <span className="text-[11px] font-mono text-zinc-400 block uppercase tracking-wider">Campaign Duration</span>
                <span className="text-sm font-semibold text-zinc-100 mt-1 block truncate">
                  {analysis.snapshot.campaignDuration}
                </span>
              </div>
            </div>
          </div>

          {/* 15. "Look Before You Sign" Section (Things to Clarify) */}
          {analysis.clarifications && analysis.clarifications.length > 0 && (
            <div className="bg-[#121017] border border-amber-500/30 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-400">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-zinc-100">Things to Clarify</h3>
                    <p className="text-xs text-zinc-400">
                      Specific points to ask the brand before signing or accepting the campaign.
                    </p>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  {analysis.clarifications.length} items
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {analysis.clarifications.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-zinc-950/80 border border-white/[0.08] flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-zinc-200">
                          {item.topic}
                        </h4>
                        {renderIndicatorBadge(item.indicator)}
                      </div>
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                        {item.explanation}
                      </p>
                    </div>

                    {item.recommendedQuestion && (
                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-zinc-400 italic truncate">
                          "{item.recommendedQuestion}"
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyQuestion(item.recommendedQuestion, idx)}
                          title="Copy question to clipboard"
                          className="shrink-0 p-1.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                        >
                          {copiedQuestionIndex === idx ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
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
            {/* 5. Deliverables */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-zinc-400" />
                  <span>Deliverables</span>
                </h3>
                {analysis.deliverablesUnclear ? (
                  renderIndicatorBadge('clarify')
                ) : (
                  renderIndicatorBadge('clear')
                )}
              </div>

              {analysis.deliverablesUnclear || analysis.deliverables.length === 0 ? (
                <div className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06] text-xs text-zinc-400">
                  The agreement does not clearly specify the deliverables.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {analysis.deliverables.map((del, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-zinc-900/60 border border-white/[0.06] text-xs">
                      <span className="font-semibold text-zinc-200 block">{del.item}</span>
                      {del.conditions && del.conditions.length > 0 && (
                        <ul className="mt-1.5 space-y-1 list-disc list-inside text-zinc-400 text-[11px]">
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

            {/* 6. Payment Terms */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-zinc-400" />
                  <span>Payment Terms</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.payment.confidence, analysis.payment.confidenceReason)}
                  {renderIndicatorBadge(analysis.payment.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/[0.06]">
                  <div>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">Total Payment</span>
                    <p className="font-semibold text-zinc-100 mt-0.5">{analysis.payment.totalAmount} ({analysis.payment.currency})</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-zinc-500 uppercase">Payment Timing</span>
                    <p className="font-semibold text-zinc-100 mt-0.5">{analysis.payment.timing}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">Advance / Deposit:</span>{' '}
                    <span className="text-zinc-300 font-medium">{analysis.payment.advanceDeposit}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Net Terms:</span>{' '}
                    <span className="text-zinc-300 font-medium">{analysis.payment.netTerms}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Payment Method:</span>{' '}
                    <span className="text-zinc-300">{analysis.payment.method}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Late Payment Terms:</span>{' '}
                    <span className="text-zinc-300">{analysis.payment.latePaymentTerms}</span>
                  </div>
                </div>

                {analysis.payment.conditionsBeforePayment && analysis.payment.conditionsBeforePayment.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06]">
                    <span className="text-[11px] font-mono text-zinc-400 block mb-1">Required Before Payment:</span>
                    <ul className="list-disc list-inside text-zinc-300 text-[11px] space-y-0.5">
                      {analysis.payment.conditionsBeforePayment.map((cond, idx) => (
                        <li key={idx}>{cond}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {renderExcerpt('payment', analysis.payment.clauseExcerpt)}
              </div>
            </div>

            {/* 7. Deadlines */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-zinc-400" />
                  <span>Deadlines</span>
                </h3>
                {analysis.hasDeadlineConflicts ? renderIndicatorBadge('clarify') : renderIndicatorBadge('clear')}
              </div>

              {analysis.hasDeadlineConflicts && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <span className="font-semibold block">Potential date conflict detected</span>
                    <span className="text-[11px] text-zinc-300">
                      The agreement references conflicting dates or milestone schedules. Confirm the exact schedule with the brand.
                    </span>
                  </div>
                </div>
              )}

              {analysis.deadlines && analysis.deadlines.length > 0 ? (
                <div className="space-y-2">
                  {analysis.deadlines.map((dl, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] text-xs flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-200">{dl.milestone}</span>
                        <span className="font-mono text-zinc-300">{dl.date}</span>
                      </div>
                      {dl.conflicts && (
                        <span className="text-[11px] text-amber-400">⚠️ {dl.conflicts}</span>
                      )}
                      {renderExcerpt(`dl_${idx}`, dl.clauseExcerpt)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">No specific deadlines identified in the text.</p>
              )}
            </div>

            {/* 8. Usage Rights */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-zinc-400" />
                  <span>Usage Rights</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.usageRights.confidence, analysis.usageRights.confidenceReason)}
                  {renderIndicatorBadge(analysis.usageRights.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2.5 text-xs">
                {analysis.usageRights.isPerpetual && (
                  <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>⚠️ <strong>Perpetual usage rights</strong>: The brand seeks rights in perpetuity without an expiration date.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">Usage Duration:</span>{' '}
                    <span className="text-zinc-200 font-semibold">{analysis.usageRights.duration}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Paid Advertising:</span>{' '}
                    <span className="text-zinc-200 font-medium capitalize">{analysis.usageRights.paidAdvertising.replace('_', ' ')}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Territory:</span>{' '}
                    <span className="text-zinc-200">{analysis.usageRights.territory}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Brand Account:</span>{' '}
                    <span className="text-zinc-200">{analysis.usageRights.brandAccountUsage}</span>
                  </div>
                </div>

                {analysis.usageRights.platforms && analysis.usageRights.platforms.length > 0 && (
                  <div>
                    <span className="text-[11px] text-zinc-500 block mb-1">Permitted Platforms:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.usageRights.platforms.map((plat, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 border border-white/[0.06]">
                          {plat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-zinc-300 pt-1 leading-relaxed">{analysis.usageRights.details}</p>
                {renderExcerpt('usage', analysis.usageRights.clauseExcerpt)}
              </div>
            </div>

            {/* 9. Exclusivity */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Ban className="w-4 h-4 text-zinc-400" />
                  <span>Exclusivity</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.exclusivity.confidence, analysis.exclusivity.confidenceReason)}
                  {renderIndicatorBadge(analysis.exclusivity.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                {analysis.exclusivity.detected ? (
                  <>
                    <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>⚠️ <strong>Exclusivity detected</strong></span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                      <div>
                        <span className="text-zinc-500">Restricted Category:</span>{' '}
                        <span className="text-zinc-200 font-semibold">{analysis.exclusivity.category}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Duration:</span>{' '}
                        <span className="text-zinc-200 font-medium">{analysis.exclusivity.duration}</span>
                      </div>
                    </div>

                    {analysis.exclusivity.restrictedCompetitors && analysis.exclusivity.restrictedCompetitors.length > 0 && (
                      <div className="pt-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Competitor Scope:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {analysis.exclusivity.restrictedCompetitors.map((comp, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 border border-white/[0.06]">
                              {comp}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-zinc-300 pt-1">{analysis.exclusivity.details}</p>
                  </>
                ) : (
                  <p className="text-xs text-zinc-400">No exclusivity clause found in the agreement.</p>
                )}

                {renderExcerpt('exclusivity', analysis.exclusivity.clauseExcerpt)}
              </div>
            </div>

            {/* 10. Revisions */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-zinc-400" />
                  <span>Revisions</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.revisions.confidence, analysis.revisions.confidenceReason)}
                  {renderIndicatorBadge(analysis.revisions.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                {analysis.revisions.isUnlimited && (
                  <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>⚠️ <strong>Unlimited revisions mentioned</strong>: May lead to endless feedback loops without additional compensation.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">Included Rounds:</span>{' '}
                    <span className="text-zinc-200 font-semibold">{analysis.revisions.includedRevisions}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Turnaround:</span>{' '}
                    <span className="text-zinc-200">{analysis.revisions.revisionTurnaround}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Feedback By:</span>{' '}
                    <span className="text-zinc-200">{analysis.revisions.requestedBy}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Additional Edits:</span>{' '}
                    <span className="text-zinc-200">{analysis.revisions.additionalCharges}</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-300 pt-1">{analysis.revisions.details}</p>
                {renderExcerpt('revisions', analysis.revisions.clauseExcerpt)}
              </div>
            </div>

            {/* 11. Cancellation / Termination */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <FileWarning className="w-4 h-4 text-zinc-400" />
                  <span>Cancellation & Termination</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.cancellation.confidence, analysis.cancellation.confidenceReason)}
                  {renderIndicatorBadge(analysis.cancellation.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                {analysis.cancellation.unpaidWorkRisk && (
                  <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>⚠️ <strong>Unpaid work risk</strong>: Brand can cancel without paying for work already completed. Consider clarifying a kill fee.</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">Brand Rights:</span>{' '}
                    <span className="text-zinc-200">{analysis.cancellation.brandCancellationRights}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Creator Rights:</span>{' '}
                    <span className="text-zinc-200">{analysis.cancellation.creatorCancellationRights}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Kill Fee:</span>{' '}
                    <span className="text-zinc-200 font-semibold">{analysis.cancellation.killFee}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Refund Obligations:</span>{' '}
                    <span className="text-zinc-200">{analysis.cancellation.refundObligations}</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-300 pt-1">{analysis.cancellation.details}</p>
                {renderExcerpt('cancellation', analysis.cancellation.clauseExcerpt)}
              </div>
            </div>

            {/* 12. Content Ownership */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-zinc-400" />
                  <span>Content Ownership</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.ownership.confidence, analysis.ownership.confidenceReason)}
                  {renderIndicatorBadge(analysis.ownership.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                {analysis.ownership.licenseType === 'unclear' && (
                  <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>⚠️ <strong>Ownership terms are unclear</strong></span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">IP Ownership:</span>{' '}
                    <span className="text-zinc-200 font-semibold">{analysis.ownership.ownershipType}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">License Type:</span>{' '}
                    <span className="text-zinc-200 capitalize">{analysis.ownership.licenseType.replace(/_/g, ' ')}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Modification Rights:</span>{' '}
                    <span className="text-zinc-200">{analysis.ownership.modificationRights}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Sublicensing:</span>{' '}
                    <span className="text-zinc-200">{analysis.ownership.sublicenseRights}</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-300 pt-1">{analysis.ownership.details}</p>
                {renderExcerpt('ownership', analysis.ownership.clauseExcerpt)}
              </div>
            </div>

            {/* 13. Advertising / Whitelisting */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-zinc-400" />
                  <span>Advertising / Whitelisting</span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {renderConfidencePill(analysis.advertising.confidence, analysis.advertising.confidenceReason)}
                  {renderIndicatorBadge(analysis.advertising.indicator)}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-zinc-500">Whitelisting Detected:</span>{' '}
                    <span className="text-zinc-200 font-semibold">{analysis.advertising.detected ? 'Yes' : 'No'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Ad Duration:</span>{' '}
                    <span className="text-zinc-200 font-medium">{analysis.advertising.duration}</span>
                  </div>
                </div>

                {analysis.advertising.adPlatforms && analysis.advertising.adPlatforms.length > 0 && (
                  <div>
                    <span className="text-[11px] text-zinc-500 block mb-1">Ad Platforms:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.advertising.adPlatforms.map((plat, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 border border-white/[0.06]">
                          {plat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-zinc-300">{analysis.advertising.details}</p>
                {renderExcerpt('advertising', analysis.advertising.clauseExcerpt)}
              </div>
            </div>

            {/* 14. Important Clauses */}
            <div className="bg-[#0e1017] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-zinc-400" />
                  <span>Important Clauses</span>
                </h3>
                <span className="text-xs text-zinc-500">{analysis.importantClauses.length} detected</span>
              </div>

              {analysis.importantClauses && analysis.importantClauses.length > 0 ? (
                <div className="space-y-2">
                  {analysis.importantClauses.map((clause, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/60 border border-white/[0.06] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-200">{clause.title}</span>
                        {renderIndicatorBadge(clause.indicator)}
                      </div>
                      <p className="text-zinc-400 text-[11px] leading-relaxed">{clause.summary}</p>
                      {renderExcerpt(`clause_${idx}`, clause.clauseExcerpt)}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">No additional special obligations identified.</p>
              )}
            </div>
          </div>

          {/* 18. Non-intrusive Disclaimer */}
          <div className="p-4 rounded-xl bg-zinc-950/60 border border-white/[0.06] text-center text-xs text-zinc-400 leading-relaxed">
            <p>
              <strong>Disclaimer:</strong> DealGuard helps summarize and organize deal terms. It does not provide legal advice. For important or unclear agreements, consider consulting a qualified legal professional.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
