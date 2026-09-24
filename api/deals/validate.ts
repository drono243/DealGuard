import type { Request, Response } from 'express';

interface DealValidationBody {
  brand_name?: string;
  deal_amount?: number | string;
  usage_start_date?: string | null;
  usage_end_date?: string | null;
  usage_type?: string;
  payment_due_date?: string | null;
  follow_up_date?: string | null;
}

export function validateDealData(data: DealValidationBody): { valid: boolean; error: string | null } {
  if (!data.brand_name || !data.brand_name.trim()) {
    return { valid: false, error: 'Please provide a brand name.' };
  }

  if (data.deal_amount !== undefined && data.deal_amount !== null) {
    const amt = Number(data.deal_amount);
    if (isNaN(amt) || amt < 0) {
      return { valid: false, error: 'Deal amount must be a valid non-negative number.' };
    }
  }

  // Usage rights date validation
  const start = data.usage_start_date?.trim();
  const end = data.usage_end_date?.trim();

  if (start && end) {
    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return { valid: false, error: 'Invalid usage rights date format.' };
    }

    if (end < start) {
      return {
        valid: false,
        error: 'Usage end date cannot be earlier than usage start date.',
      };
    }
  }

  return { valid: true, error: null };
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const validation = validateDealData(req.body || {});
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  return res.status(200).json({ valid: true });
}
