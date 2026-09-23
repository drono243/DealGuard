import crypto from 'crypto';

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  planId: string;
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId =
    process.env.RAZORPAY_KEY_ID ||
    process.env.VITE_RAZORPAY_KEY_ID ||
    '';

  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const planId = process.env.RAZORPAY_PLAN_ID || '';

  return { keyId, keySecret, webhookSecret, planId };
}

function getAuthHeader(keyId: string, keySecret: string): string {
  const token = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return `Basic ${token}`;
}

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

export interface CreateSubscriptionParams {
  planId?: string;
  totalCount?: number;
  startAtUnix?: number;
  notes?: Record<string, string>;
  customerNotify?: 0 | 1;
}

export interface RazorpaySubscriptionResponse {
  id: string;
  entity: string;
  plan_id: string;
  status: string;
  current_start?: number | null;
  current_end?: number | null;
  ended_at?: number | null;
  charge_at?: number | null;
  start_at?: number | null;
  end_at?: number | null;
  auth_attempts?: number;
  total_count?: number;
  paid_count?: number;
  customer_notify?: boolean;
  short_url?: string;
  has_scheduled_changes?: boolean;
  change_scheduled_at?: number | null;
  source?: string;
  notes?: Record<string, string>;
  error?: {
    code: string;
    description: string;
  };
}

/**
 * Creates a Razorpay Subscription with an optional start_at timestamp for a free trial.
 */
export async function createRazorpaySubscription(
  params: CreateSubscriptionParams
): Promise<RazorpaySubscriptionResponse> {
  const { keyId, keySecret, planId: defaultPlanId } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay API keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.');
  }

  const activePlanId = params.planId || defaultPlanId;
  if (!activePlanId) {
    throw new Error('Razorpay Plan ID is missing. Please set RAZORPAY_PLAN_ID.');
  }

  const payload: Record<string, unknown> = {
    plan_id: activePlanId,
    total_count: params.totalCount || 60, // 5 years of monthly cycles
    quantity: 1,
    customer_notify: params.customerNotify !== undefined ? params.customerNotify : 1,
  };

  if (params.startAtUnix) {
    payload.start_at = params.startAtUnix;
  }

  if (params.notes) {
    payload.notes = params.notes;
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as RazorpaySubscriptionResponse;

  if (!response.ok) {
    const errorMsg = data?.error?.description || `Razorpay error: ${response.statusText}`;
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Retrieves the status and details of an existing Razorpay Subscription.
 */
export async function getRazorpaySubscription(
  subscriptionId: string
): Promise<RazorpaySubscriptionResponse> {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${subscriptionId}`, {
    method: 'GET',
    headers: {
      Authorization: getAuthHeader(keyId, keySecret),
    },
  });

  const data = (await response.json()) as RazorpaySubscriptionResponse;

  if (!response.ok) {
    const errorMsg = data?.error?.description || `Razorpay error: ${response.statusText}`;
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Cancels a subscription in Razorpay.
 * @param cancelAtCycleEnd If true (1), subscription remains active until period ends. If false (0), cancels immediately (used during free trial).
 */
export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd = false
): Promise<RazorpaySubscriptionResponse> {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay API keys are not configured.');
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify({
      cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
    }),
  });

  const data = (await response.json()) as RazorpaySubscriptionResponse;

  if (!response.ok) {
    const errorMsg = data?.error?.description || `Failed to cancel subscription: ${response.statusText}`;
    throw new Error(errorMsg);
  }

  return data;
}

/**
 * Creates the standard monthly ₹399 plan in Razorpay if not already set.
 */
export async function createMonthlyPlan(
  planName = 'DealGuard Pro',
  amountInPaise = 39900
): Promise<{ id: string; name: string; amount: number }> {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials not configured.');
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify({
      period: 'monthly',
      interval: 1,
      item: {
        name: planName,
        amount: amountInPaise,
        currency: 'INR',
        description: 'Monthly recurring subscription for DealGuard Pro creator suite.',
      },
      notes: {
        product: 'DealGuard',
      },
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.description || 'Failed to create Razorpay plan.');
  }

  return {
    id: data.id,
    name: data.item?.name || planName,
    amount: data.item?.amount || amountInPaise,
  };
}

/**
 * Verifies Razorpay checkout authorization signature:
 * HMAC-SHA256(payment_id + "|" + subscription_id, RAZORPAY_KEY_SECRET)
 */
export function verifySubscriptionPaymentSignature(
  paymentId: string,
  subscriptionId: string,
  signature: string
): boolean {
  const { keySecret } = getRazorpayConfig();
  if (!keySecret) return false;

  const body = `${paymentId}|${subscriptionId}`;
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(body)
    .digest('hex');

  return expectedSignature === signature;
}

/**
 * Verifies Razorpay webhook payload signature:
 * HMAC-SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)
 */
export function verifyWebhookSignature(
  rawBody: string | Buffer,
  signature: string
): boolean {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) return false;

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  return expectedSignature === signature;
}
