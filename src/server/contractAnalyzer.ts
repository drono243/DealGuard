import { ai } from './geminiClient.js';

export interface DealSnapshot {
  brandName: string;
  paymentAmount: string;
  paymentCurrency: string;
  paymentTiming: string;
  deliverablesSummary: string;
  deadlinesSummary: string;
  campaignDuration: string;
}

export interface DeliverableItem {
  item: string;
  conditions: string[];
  status: 'specified' | 'unclear';
  clauseExcerpt?: string;
}

export interface PaymentTermsData {
  totalAmount: string;
  currency: string;
  timing: string;
  method: string;
  advanceDeposit: string;
  milestonePayments: string[];
  netTerms: string;
  conditionsBeforePayment: string[];
  latePaymentTerms: string;
  indicator: 'clear' | 'review' | 'clarify';
  indicatorReason?: string;
  clauseExcerpt?: string;
}

export interface DeadlineItem {
  milestone: string;
  date: string;
  conflicts: string | null;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface UsageRightsData {
  duration: string;
  platforms: string[];
  paidAdvertising: 'allowed' | 'not_allowed' | 'not_specified';
  whitelisting: 'allowed' | 'not_allowed' | 'not_specified';
  territory: string;
  brandAccountUsage: string;
  isPerpetual: boolean;
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface ExclusivityData {
  detected: boolean;
  category: string;
  duration: string;
  restrictedCompetitors: string[];
  platforms: string[];
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface RevisionsData {
  includedRevisions: string;
  isUnlimited: boolean;
  requestedBy: string;
  revisionTurnaround: string;
  additionalCharges: string;
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface CancellationData {
  brandCancellationRights: string;
  creatorCancellationRights: string;
  killFee: string;
  unpaidWorkRisk: boolean;
  refundObligations: string;
  contentRemoval: string;
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface OwnershipData {
  ownershipType: string;
  isWorkForHire: boolean;
  licenseType: 'limited_license' | 'exclusive_license' | 'non_exclusive_license' | 'full_ownership_transfer' | 'unclear';
  modificationRights: string;
  sublicenseRights: string;
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface AdvertisingData {
  detected: boolean;
  duration: string;
  adPlatforms: string[];
  adAccountAccess: string;
  details: string;
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface ImportantClauseItem {
  title: string;
  summary: string;
  category: 'deliverables' | 'legal' | 'compliance' | 'reputation' | 'other';
  indicator: 'clear' | 'review' | 'clarify';
  clauseExcerpt?: string;
}

export interface ClarificationItem {
  topic: string;
  explanation: string;
  recommendedQuestion: string;
  priority: 'important' | 'moderate' | 'advisory';
  indicator: 'clarify' | 'review';
}

export interface ContractAnalysisResult {
  snapshot: DealSnapshot;
  deliverables: DeliverableItem[];
  deliverablesUnclear: boolean;
  payment: PaymentTermsData;
  deadlines: DeadlineItem[];
  hasDeadlineConflicts: boolean;
  usageRights: UsageRightsData;
  exclusivity: ExclusivityData;
  revisions: RevisionsData;
  cancellation: CancellationData;
  ownership: OwnershipData;
  advertising: AdvertisingData;
  importantClauses: ImportantClauseItem[];
  clarifications: ClarificationItem[];
  analyzedAt: string;
}

const SYSTEM_PROMPT = `You are DealGuard's Creator Contract & Deal Terms Checker.
Your purpose is to help creators (influencers, YouTubers, streamers, UGC creators) quickly understand a brand deal contract, agreement, or term sheet before accepting it.

CRITICAL RULES:
1. You are an organization and analysis tool, NOT a legal advice tool. Do NOT provide legal advice or declare contracts/clauses valid, invalid, or illegal.
2. Never invent or assume missing information. If information is not explicitly stated in the text, you MUST use "Not specified" or state that the checker did not find that term.
3. Distinguish explicit terms from inferred context. Flag ambiguity instead of guessing.
4. Preserve numbers, dates, currencies, durations, and percentages accurately.
5. If the agreement contains contradictory terms (e.g. conflicting dates), surface the contradiction.
6. For each finding, assign an indicator:
   - "clear" (🟢 Green): Term is clearly and explicitly defined.
   - "review" (🟡 Yellow): Term exists but has notable constraints, conditions, or missing parameters that need creator attention.
   - "clarify" (🔴 Red): High-importance item that is absent, ambiguous, grants perpetual/unlimited rights, or creates uncompensated obligations.
   Do NOT compute an overall score, risk grade, percentage, or rating.
7. Where possible, include a faithful, concise quotation or excerpt in "clauseExcerpt" from the provided text showing where the clause appears. Do not fabricate quotes.
8. Look out specifically for creator-sensitive points:
   - Perpetual usage rights (isPerpetual: true)
   - Unlimited revisions (isUnlimited: true)
   - Paid advertising / whitelisting (Spark Ads, Meta Partnership Ads, etc.)
   - Brand cancellation without paying for completed work (unpaidWorkRisk: true)
   - Competitor exclusivity restrictions
   - Late payment penalties or missing payment dates

You must output strictly valid JSON matching this schema:
{
  "snapshot": {
    "brandName": string,
    "paymentAmount": string,
    "paymentCurrency": string,
    "paymentTiming": string,
    "deliverablesSummary": string,
    "deadlinesSummary": string,
    "campaignDuration": string
  },
  "deliverables": [
    {
      "item": string,
      "conditions": [string],
      "status": "specified" | "unclear",
      "clauseExcerpt": string
    }
  ],
  "deliverablesUnclear": boolean,
  "payment": {
    "totalAmount": string,
    "currency": string,
    "timing": string,
    "method": string,
    "advanceDeposit": string,
    "milestonePayments": [string],
    "netTerms": string,
    "conditionsBeforePayment": [string],
    "latePaymentTerms": string,
    "indicator": "clear" | "review" | "clarify",
    "indicatorReason": string,
    "clauseExcerpt": string
  },
  "deadlines": [
    {
      "milestone": string,
      "date": string,
      "conflicts": string | null,
      "indicator": "clear" | "review" | "clarify",
      "clauseExcerpt": string
    }
  ],
  "hasDeadlineConflicts": boolean,
  "usageRights": {
    "duration": string,
    "platforms": [string],
    "paidAdvertising": "allowed" | "not_allowed" | "not_specified",
    "whitelisting": "allowed" | "not_allowed" | "not_specified",
    "territory": string,
    "brandAccountUsage": string,
    "isPerpetual": boolean,
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "exclusivity": {
    "detected": boolean,
    "category": string,
    "duration": string,
    "restrictedCompetitors": [string],
    "platforms": [string],
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "revisions": {
    "includedRevisions": string,
    "isUnlimited": boolean,
    "requestedBy": string,
    "revisionTurnaround": string,
    "additionalCharges": string,
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "cancellation": {
    "brandCancellationRights": string,
    "creatorCancellationRights": string,
    "killFee": string,
    "unpaidWorkRisk": boolean,
    "refundObligations": string,
    "contentRemoval": string,
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "ownership": {
    "ownershipType": string,
    "isWorkForHire": boolean,
    "licenseType": "limited_license" | "exclusive_license" | "non_exclusive_license" | "full_ownership_transfer" | "unclear",
    "modificationRights": string,
    "sublicenseRights": string,
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "advertising": {
    "detected": boolean,
    "duration": string,
    "adPlatforms": [string],
    "adAccountAccess": string,
    "details": string,
    "indicator": "clear" | "review" | "clarify",
    "clauseExcerpt": string
  },
  "importantClauses": [
    {
      "title": string,
      "summary": string,
      "category": "deliverables" | "legal" | "compliance" | "reputation" | "other",
      "indicator": "clear" | "review" | "clarify",
      "clauseExcerpt": string
    }
  ],
  "clarifications": [
    {
      "topic": string,
      "explanation": string,
      "recommendedQuestion": string,
      "priority": "important" | "moderate" | "advisory",
      "indicator": "clarify" | "review"
    }
  ]
}`;

export async function analyzeContractText(rawText: string): Promise<ContractAnalysisResult> {
  const text = (rawText || '').trim();
  if (!text || text.length < 20) {
    throw new Error('Agreement text is too short to analyze. Please provide deal terms or contract clauses.');
  }

  if (text.length > 100000) {
    throw new Error('Agreement text exceeds the 100,000 character limit. Please paste the key sections of your agreement.');
  }

  // Security: Do not log full contract text to server console
  console.log(`[DealGuard] Analyzing agreement text: length=${text.length} chars`);

  let responseText = '';
  const modelsToTry = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              { text: 'Analyze the following brand deal contract/agreement text thoroughly according to your system instructions:\n\n' + text },
            ],
          },
        ],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });
      responseText = response.text || '';
      if (responseText) break;
    } catch (err: any) {
      console.warn(`[DealGuard] Model ${model} call failed:`, err?.message || err);
      if (i === modelsToTry.length - 1) {
        throw new Error('Analysis service is temporarily busy. Please retry in a few moments.');
      }
      // Brief pause before trying fallback
      await new Promise((res) => setTimeout(res, 800));
    }
  }

  if (!responseText) {
    throw new Error('The analysis service did not return a response. Please try again.');
  }

  try {
    // Clean potential markdown fences if present
    const cleaned = responseText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);

    return {
      snapshot: parsed.snapshot || {
        brandName: 'Not specified',
        paymentAmount: 'Not specified',
        paymentCurrency: 'Not specified',
        paymentTiming: 'Not specified',
        deliverablesSummary: 'Not specified',
        deadlinesSummary: 'Not specified',
        campaignDuration: 'Not specified',
      },
      deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables : [],
      deliverablesUnclear: Boolean(parsed.deliverablesUnclear),
      payment: parsed.payment || {
        totalAmount: 'Not specified',
        currency: 'Not specified',
        timing: 'Not specified',
        method: 'Not specified',
        advanceDeposit: 'Not specified',
        milestonePayments: [],
        netTerms: 'Not specified',
        conditionsBeforePayment: [],
        latePaymentTerms: 'Not specified',
        indicator: 'clarify',
        indicatorReason: 'Payment terms not clearly stated',
      },
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
      hasDeadlineConflicts: Boolean(parsed.hasDeadlineConflicts),
      usageRights: parsed.usageRights || {
        duration: 'Not specified',
        platforms: [],
        paidAdvertising: 'not_specified',
        whitelisting: 'not_specified',
        territory: 'Not specified',
        brandAccountUsage: 'Not specified',
        isPerpetual: false,
        details: 'Usage rights were not clearly identified in the text.',
        indicator: 'clarify',
      },
      exclusivity: parsed.exclusivity || {
        detected: false,
        category: 'Not specified',
        duration: 'Not specified',
        restrictedCompetitors: [],
        platforms: [],
        details: 'No exclusivity clause found.',
        indicator: 'clear',
      },
      revisions: parsed.revisions || {
        includedRevisions: 'Not specified',
        isUnlimited: false,
        requestedBy: 'Not specified',
        revisionTurnaround: 'Not specified',
        additionalCharges: 'Not specified',
        details: 'Revision terms not clearly identified.',
        indicator: 'review',
      },
      cancellation: parsed.cancellation || {
        brandCancellationRights: 'Not specified',
        creatorCancellationRights: 'Not specified',
        killFee: 'Not specified',
        unpaidWorkRisk: false,
        refundObligations: 'Not specified',
        contentRemoval: 'Not specified',
        details: 'Cancellation terms not specified.',
        indicator: 'review',
      },
      ownership: parsed.ownership || {
        ownershipType: 'Not specified',
        isWorkForHire: false,
        licenseType: 'unclear',
        modificationRights: 'Not specified',
        sublicenseRights: 'Not specified',
        details: 'Ownership terms are unclear.',
        indicator: 'clarify',
      },
      advertising: parsed.advertising || {
        detected: false,
        duration: 'Not specified',
        adPlatforms: [],
        adAccountAccess: 'Not specified',
        details: 'No paid advertising or whitelisting terms identified.',
        indicator: 'clear',
      },
      importantClauses: Array.isArray(parsed.importantClauses) ? parsed.importantClauses : [],
      clarifications: Array.isArray(parsed.clarifications) ? parsed.clarifications : [],
      analyzedAt: new Date().toISOString(),
    };
  } catch (parseErr) {
    console.error('[DealGuard] Failed to parse analysis JSON response');
    throw new Error('Received an unexpected response format from the terms analyzer. Please try again.');
  }
}
