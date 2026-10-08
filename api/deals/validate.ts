import { authenticateRequest } from '../../src/server/supabaseAdmin.js';
import { sendJson, parseJsonBody } from '../../src/server/apiUtils.js';

interface DealValidationBody {
  brand_name?: unknown;
  deal_amount?: unknown;
  usage_start_date?: unknown;
  usage_end_date?: unknown;
  usage_type?: unknown;
  payment_due_date?: unknown;
  follow_up_date?: unknown;
}

const ALLOWED_USAGE_TYPES = new Set(['none', 'organic', 'paid_ads', 'paid_and_organic']);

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
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  // Authenticate user request
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  const user = await authenticateRequest(authHeader);

  if (!user) {
    return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
  }

  const body = await parseJsonBody(req);
  const validation = validateDealData(body || {});
  if (!validation.valid) {
    return sendJson(res, 400, { error: validation.error });
  }

  return sendJson(res, 200, { valid: true });
}
