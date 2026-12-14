import { authenticateRequest } from '../../supabaseAdmin.js';
import {
  sendJson,
  parseJsonBody,
  PayloadTooLargeError,
  InvalidJsonError,
} from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';
import { isValidSingleEmail } from '../../../lib/dealLifecycle.js';

interface DealValidationBody {
  brand_name?: unknown;
  deal_amount?: unknown;
  currency?: unknown;
  deliverables?: unknown;
  payment_status?: unknown;
  deal_status?: unknown;
  workflow_stage?: unknown;
  closure_outcome?: unknown;
  reminder_config?: unknown;
  brand_email_changed?: unknown;
  notes?: unknown;
  usage_start_date?: unknown;
  usage_end_date?: unknown;
  usage_type?: unknown;
  payment_due_date?: unknown;
  follow_up_date?: unknown;
}

const ALLOWED_USAGE_TYPES = new Set(['none', 'organic', 'paid_ads', 'paid_and_organic']);
const ALLOWED_PAYMENT_STATUSES = new Set(['pending', 'paid', 'overdue']);
const ALLOWED_DEAL_STATUSES = new Set(['active', 'completed', 'cancelled']);
const ALLOWED_WORKFLOW_STAGES = new Set([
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
]);
const ALLOWED_CLOSURE_OUTCOMES = new Set([
  'paid_closed',
  'renewed',
  'cancelled_no_pay',
  'archived',
]);
const ALLOWED_CURRENCIES = new Set(['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'AED']);
const ALLOWED_REMINDER_MODES = new Set(['draft_only', 'scheduled_alert', 'auto_email']);

export function validateDealData(data: DealValidationBody): { valid: boolean; error: string | null } {
  if (data.brand_name === undefined || typeof data.brand_name !== 'string' || !data.brand_name.trim()) {
    return { valid: false, error: 'Please provide a valid brand name.' };
  }

  const brand = data.brand_name.trim();
  if (brand.length > 200) {
    return { valid: false, error: 'Brand name cannot exceed 200 characters.' };
  }

  if (data.deal_amount !== undefined && data.deal_amount !== null && data.deal_amount !== '') {
    const amt = Number(data.deal_amount);
    if (!Number.isFinite(amt) || amt < 0 || amt > 1000000000) {
      return { valid: false, error: 'Deal amount must be a valid non-negative number up to 1,000,000,000.' };
    }
  }

  if (data.currency !== undefined && data.currency !== null && data.currency !== '') {
    if (typeof data.currency !== 'string' || !ALLOWED_CURRENCIES.has(data.currency.trim().toUpperCase())) {
      return { valid: false, error: 'Invalid currency code specified.' };
    }
  }

  if (data.payment_status !== undefined && data.payment_status !== null) {
    if (typeof data.payment_status !== 'string' || !ALLOWED_PAYMENT_STATUSES.has(data.payment_status)) {
      return { valid: false, error: 'Invalid payment status specified.' };
    }
  }

  if (data.deal_status !== undefined && data.deal_status !== null) {
    if (typeof data.deal_status !== 'string' || !ALLOWED_DEAL_STATUSES.has(data.deal_status)) {
      return { valid: false, error: 'Invalid deal status specified.' };
    }
  }

  if (data.workflow_stage !== undefined && data.workflow_stage !== null) {
    if (typeof data.workflow_stage !== 'string' || !ALLOWED_WORKFLOW_STAGES.has(data.workflow_stage)) {
      return { valid: false, error: 'Invalid workflow stage specified.' };
    }
  }

  if (data.closure_outcome !== undefined && data.closure_outcome !== null) {
    if (typeof data.closure_outcome !== 'string' || !ALLOWED_CLOSURE_OUTCOMES.has(data.closure_outcome)) {
      return { valid: false, error: 'Invalid closure outcome specified.' };
    }
  }

  if (data.reminder_config !== undefined && data.reminder_config !== null) {
    if (typeof data.reminder_config !== 'object' || Array.isArray(data.reminder_config)) {
      return { valid: false, error: 'Invalid reminder configuration object.' };
    }
    const rc = data.reminder_config as Record<string, unknown>;
    if (rc.mode !== undefined && rc.mode !== null) {
      if (typeof rc.mode !== 'string' || !ALLOWED_REMINDER_MODES.has(rc.mode)) {
        return { valid: false, error: 'Invalid reminder automation mode specified.' };
      }
    }
    if (rc.brandContactName !== undefined && rc.brandContactName !== null) {
      if (typeof rc.brandContactName !== 'string' || rc.brandContactName.trim().length > 80) {
        return { valid: false, error: 'Brand contact name cannot exceed 80 characters.' };
      }
    }
    if (rc.brandReminderNote !== undefined && rc.brandReminderNote !== null) {
      if (typeof rc.brandReminderNote !== 'string' || rc.brandReminderNote.trim().length > 300) {
        return { valid: false, error: 'Message to brand cannot exceed 300 characters.' };
      }
    }
    if (rc.brandContactEmail !== undefined && rc.brandContactEmail !== null && String(rc.brandContactEmail).trim() !== '') {
      if (!isValidSingleEmail(rc.brandContactEmail)) {
        return { valid: false, error: 'Please enter a single valid brand contact email address.' };
      }
    }
    if (rc.enabled !== false && rc.mode === 'auto_email' && rc.emailBrandContact === true) {
      if (!isValidSingleEmail(rc.brandContactEmail)) {
        return { valid: false, error: 'A valid brand contact email is required when emailing the brand.' };
      }
      if (rc.brandConsentConfirmed !== true) {
        return { valid: false, error: 'Please confirm permission to email this brand contact.' };
      }
    }
  }

  if (data.deliverables !== undefined && data.deliverables !== null) {
    if (typeof data.deliverables !== 'string' || data.deliverables.length > 2000) {
      return { valid: false, error: 'Deliverables description cannot exceed 2,000 characters.' };
    }
  }

  if (data.notes !== undefined && data.notes !== null) {
    if (typeof data.notes !== 'string' || data.notes.length > 5000) {
      return { valid: false, error: 'Deal notes cannot exceed 5,000 characters.' };
    }
  }

  if (data.usage_type !== undefined && data.usage_type !== null) {
    if (typeof data.usage_type !== 'string' || !ALLOWED_USAGE_TYPES.has(data.usage_type)) {
      return { valid: false, error: 'Invalid usage type specified.' };
    }
  }

  const validateDateField = (fieldName: string, value: unknown): string | null => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') return `${fieldName} must be a valid date string.`;
    const trimmed = value.trim();
    if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return `${fieldName} must follow YYYY-MM-DD format.`;
    }
    const d = new Date(trimmed);
    if (isNaN(d.getTime())) {
      return `${fieldName} contains an invalid date value.`;
    }
    return null;
  };

  const startErr = validateDateField('Usage start date', data.usage_start_date);
  if (startErr) return { valid: false, error: startErr };

  const endErr = validateDateField('Usage end date', data.usage_end_date);
  if (endErr) return { valid: false, error: endErr };

  const payErr = validateDateField('Payment due date', data.payment_due_date);
  if (payErr) return { valid: false, error: payErr };

  const followErr = validateDateField('Follow-up date', data.follow_up_date);
  if (followErr) return { valid: false, error: followErr };

  // Usage rights date range validation
  const start = typeof data.usage_start_date === 'string' ? data.usage_start_date.trim() : '';
  const end = typeof data.usage_end_date === 'string' ? data.usage_end_date.trim() : '';

  if (start && end) {
    if (end < start) {
      return {
        valid: false,
        error: 'Usage end date cannot be earlier than usage start date.',
      };
    }
  }

  return { valid: true, error: null };
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 120, windowMs: 60000, prefix: 'deal-validate-ip' })) {
      return;
    }

    // Authenticate user request
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    if (await enforceRateLimit(req, res, user.id, { limit: 60, windowMs: 60000, prefix: 'deal-validate' })) {
      return;
    }

    const body = await parseJsonBody(req, 64 * 1024);

    // Rate-limit saves that add or modify brandContactEmail to prevent recipient abuse
    if (body?.brand_email_changed === true) {
      if (
        await enforceRateLimit(req, res, user.id, {
          limit: 10,
          windowMs: 3600000,
          prefix: 'deal-brand-email-change',
        })
      ) {
        return;
      }
    }

    const validation = validateDealData(body || {});
    if (!validation.valid) {
      return sendJson(res, 400, { error: validation.error });
    }

    return sendJson(res, 200, { valid: true });
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[DealGuard API Error: /api/deals/validate]:', error?.message || error);
    return sendJson(res, 500, { error: 'Failed to validate deal data.' });
  }
}
