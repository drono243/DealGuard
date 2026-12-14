import crypto from 'crypto';

export class RazorpayApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'RazorpayApiError';
    this.status = status;
    this.code = code;
  }
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  monthlyPlanId: string;
  yearlyPlanId: string;
}

const PLACEHOLDER_VALUES = new Set([
  'rzp_test_yourkeyidhere',
  'yourrazorpaykeysecrethere',
  'yourrazorpaywebhooksecrethere',
  'plan_monthly_youridhere',
  'plan_yearly_youridhere',
]);

export function sanitizeRazorpayEnv(rawValue: string | undefined, envNames: string[]): string {
  if (!rawValue || typeof rawValue !== 'string') return '';
  let cleaned = rawValue.replace(/[\r\n]/g, '').trim();
  for (const name of envNames) {
    const prefixRegex = new RegExp(`^${name}\\s*=\\s*`, 'i');
    if (prefixRegex.test(cleaned)) {
      cleaned = cleaned.replace(prefixRegex, '').trim();
    }
  }
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  if (!cleaned || PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) {
    return '';
  }
  return cleaned;
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId = sanitizeRazorpayEnv(
    process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID,
    ['RAZORPAY_KEY_ID', 'VITE_RAZORPAY_KEY_ID']
  );

  const keySecret = sanitizeRazorpayEnv(process.env.RAZORPAY_KEY_SECRET, ['RAZORPAY_KEY_SECRET']);
  const webhookSecret = sanitizeRazorpayEnv(process.env.RAZORPAY_WEBHOOK_SECRET, ['RAZORPAY_WEBHOOK_SECRET']);

  // Monthly plan: check RAZORPAY_MONTHLY_PLAN_ID then fall back to RAZORPAY_PLAN_ID
  const monthlyPlanId = sanitizeRazorpayEnv(
    process.env.RAZORPAY_MONTHLY_PLAN_ID || process.env.RAZORPAY_PLAN_ID,
    ['RAZORPAY_MONTHLY_PLAN_ID', 'RAZORPAY_PLAN_ID']
  );

  // Yearly plan
  const yearlyPlanId = sanitizeRazorpayEnv(process.env.RAZORPAY_YEARLY_PLAN_ID, ['RAZORPAY_YEARLY_PLAN_ID']);

  return { keyId, keySecret, webhookSecret, monthlyPlanId, yearlyPlanId };
}

export function getPlanDetailsForCycle(cycle: 'monthly' | 'yearly' = 'monthly') {
  const config = getRazorpayConfig();

  if (cycle === 'yearly') {
    const planId = config.yearlyPlanId;
    if (!planId) {
      throw new RazorpayApiError(
        503,
        'RAZORPAY_PLAN_MISSING',
        'Razorpay Yearly Plan ID is missing. Please set RAZORPAY_YEARLY_PLAN_ID in server environment variables.'
      );
    }
    return {
      planId,
      amount: 359900, // ₹3,599 in paise
      currency: 'INR',
      interval: 'yearly',
      planName: 'DealGuard Pro (Yearly)',
      totalCount: 5, // 5 years
    };
  }

  // Monthly
  const planId = config.monthlyPlanId;
  if (!planId) {
    throw new RazorpayApiError(
      503,
      'RAZORPAY_PLAN_MISSING',
      'Razorpay Monthly Plan ID is missing. Please set RAZORPAY_MONTHLY_PLAN_ID or RAZORPAY_PLAN_ID in server environment variables.'
    );
  }
  return {
    planId,
    amount: 39900, // ₹399 in paise
    currency: 'INR',
    interval: 'monthly',
    planName: 'DealGuard Pro (Monthly)',
    totalCount: 60, // 5 years of months
  };
}

function getAuthHeader(keyId: string, keySecret: string): string {
  const token = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return `Basic ${token}`;
}

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

async function parseRazorpayJson<T = any>(response: Response): Promise<T> {
  const rawText = await response.text();
  if (!rawText) return {} as T;
  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new RazorpayApiError(
      503,
      'PROVIDER_UNAVAILABLE',
      `Payment provider returned an unexpected response (HTTP ${response.status}). Please try again shortly.`
    );
  }
}

function mapRazorpayHttpError(httpStatus: number, statusText: string, data: any, context: 'create' | 'get' | 'cancel'): RazorpayApiError {
  const rawDesc = String(data?.error?.description || statusText || 'Unknown payment provider error').trim();
  const rawCode = String(data?.error?.code || '').trim();
  const combined = `${rawCode} ${rawDesc}`.toLowerCase();

  if (httpStatus === 401 || combined.includes('authentication failed') || combined.includes('unauthorized')) {
    return new RazorpayApiError(
      503,
      'RAZORPAY_AUTH_FAILED',
      'Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are invalid or mismatched. Please verify them in server environment variables.'
    );
  }

  if (
    context === 'create' &&
    (httpStatus === 400 || httpStatus === 404) &&
    (combined.includes('plan') || combined.includes('does not exist') || combined.includes('invalid id') || combined.includes('id provided'))
  ) {
    return new RazorpayApiError(
      400,
      'RAZORPAY_INVALID_PLAN',
      'Configured Razorpay Plan ID was not found for the active Test/Live key mode. Please verify RAZORPAY_MONTHLY_PLAN_ID and RAZORPAY_YEARLY_PLAN_ID.'
    );
  }

  if (httpStatus === 429) {
    return new RazorpayApiError(
      429,
      'RATE_LIMIT_EXCEEDED',
      'Payment provider is temporarily busy. Please wait a moment and try again.'
    );
  }

  if (httpStatus >= 500) {
    return new RazorpayApiError(
      503,
      'PROVIDER_UNAVAILABLE',
      'Razorpay payment service is temporarily unavailable. Please try again shortly.'
    );
  }

  return new RazorpayApiError(httpStatus >= 400 && httpStatus < 500 ? 400 : 503, 'RAZORPAY_ERROR', rawDesc);
}

export interface CreateSubscriptionParams {
  planId: string;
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
    field?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
}

/**
 * Creates a Razorpay Subscription with optional start_at timestamp.
 */
export async function createRazorpaySubscription(
  params: CreateSubscriptionParams
): Promise<RazorpaySubscriptionResponse> {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new RazorpayApiError(
      503,
      'RAZORPAY_CONFIG_MISSING',
      'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server.'
    );
  }

  if (!params.planId) {
    throw new RazorpayApiError(503, 'RAZORPAY_PLAN_MISSING', 'Razorpay Plan ID is missing.');
  }

  const payload: Record<string, unknown> = {
    plan_id: params.planId,
    total_count: params.totalCount || 60,
    quantity: 1,
    customer_notify: params.customerNotify !== undefined ? params.customerNotify : 1,
  };

  if (params.startAtUnix) {
    payload.start_at = params.startAtUnix;
  }

  if (params.notes) {
    payload.notes = params.notes;
  }

  console.log('[Razorpay Subscriptions] Outgoing create request:', {
    plan_id: payload.plan_id,
    total_count: payload.total_count,
    start_at: payload.start_at,
  });

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify(payload),
  });

  const data = await parseRazorpayJson<RazorpaySubscriptionResponse>(response);

  if (!response.ok) {
    console.error('[Razorpay Subscription Create Failed]', {
      httpStatus: response.status,
      statusText: response.statusText,
      error: data?.error,
    });
    throw mapRazorpayHttpError(response.status, response.statusText, data, 'create');
  }

  console.log('[Razorpay Subscription Created Successfully]', {
    id: data.id,
    plan_id: data.plan_id,
    status: data.status,
  });

  return data;
}

function assertValidSubscriptionId(subscriptionId: string): void {
  if (!subscriptionId || typeof subscriptionId !== 'string' || !/^[a-zA-Z0-9_-]{4,64}$/.test(subscriptionId)) {
    throw new RazorpayApiError(400, 'INVALID_SUBSCRIPTION_ID', 'Invalid Razorpay subscription ID format.');
  }
}

/**
 * Cancels an active or trialing Razorpay subscription.
 */
export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd: boolean = true
): Promise<RazorpaySubscriptionResponse> {
  assertValidSubscriptionId(subscriptionId);
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new RazorpayApiError(
      503,
      'RAZORPAY_CONFIG_MISSING',
      'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.'
    );
  }

  const payload = {
    cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
  };

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify(payload),
  });

  const data = await parseRazorpayJson<RazorpaySubscriptionResponse>(response);

  if (!response.ok) {
    throw mapRazorpayHttpError(response.status, response.statusText, data, 'cancel');
  }

  return data;
}

/**
 * Fetches real-time subscription details directly from Razorpay.
 */
export async function getRazorpaySubscription(
  subscriptionId: string
): Promise<RazorpaySubscriptionResponse> {
  assertValidSubscriptionId(subscriptionId);
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new RazorpayApiError(
      503,
      'RAZORPAY_CONFIG_MISSING',
      'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.'
    );
  }

  const response = await fetch(`${RAZORPAY_API_BASE}/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: 'GET',
    headers: {
      Authorization: getAuthHeader(keyId, keySecret),
    },
  });

  const data = await parseRazorpayJson<RazorpaySubscriptionResponse>(response);

  if (!response.ok) {
    throw mapRazorpayHttpError(response.status, response.statusText, data, 'get');
  }

  return data;
}

/**
 * Constant-time string/hex comparison to protect against timing attacks.
 */
function timingSafeHexCompare(a: string, b: string): boolean {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (
    cleanA.length !== cleanB.length ||
    cleanA.length === 0 ||
    cleanA.length % 2 !== 0 ||
    !/^[0-9a-f]+$/.test(cleanA) ||
    !/^[0-9a-f]+$/.test(cleanB)
  ) {
    return false;
  }
  const bufA = Buffer.from(cleanA, 'hex');
  const bufB = Buffer.from(cleanB, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the HMAC-SHA256 signature returned by Razorpay Checkout upon mandate authorization.
 */
export function verifySubscriptionPaymentSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
}): boolean {
  const { keySecret } = getRazorpayConfig();

  if (!keySecret) {
    console.error('[DealGuard Security] RAZORPAY_KEY_SECRET is missing. Cannot verify subscription signature.');
    return false;
  }

  if (!params.paymentId || !params.subscriptionId || !params.signature) {
    return false;
  }

  const payload = `${params.paymentId}|${params.subscriptionId}`;
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(payload)
    .digest('hex');

  const isValid = timingSafeHexCompare(expectedSignature, params.signature);
  if (!isValid) {
    console.warn('[DealGuard Security] Subscription signature verification failed (mismatch).');
  }

  return isValid;
}

/**
 * Verifies Razorpay Webhook signature from the X-Razorpay-Signature header.
 */
export function verifyWebhookSignature(rawBody: string | Buffer, receivedSignature: string): boolean {
  const { webhookSecret } = getRazorpayConfig();

  if (!webhookSecret) {
    console.error('[DealGuard Security] RAZORPAY_WEBHOOK_SECRET is missing. Webhook signature validation aborted.');
    return false;
  }

  if (!rawBody || !receivedSignature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const isValid = timingSafeHexCompare(expectedSignature, receivedSignature);
  if (!isValid) {
    console.warn('[DealGuard Security] Webhook signature verification failed (mismatch).');
  }

  return isValid;
}

/**
 * Creates a plan in Razorpay (e.g. monthly ₹399 or yearly ₹3,599).
 */
export async function createPlan(params: {
  name: string;
  amountInPaise: number;
  period: 'monthly' | 'yearly';
  description?: string;
}) {
  const { keyId, keySecret } = getRazorpayConfig();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay API keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.');
  }

  const payload = {
    period: params.period,
    interval: 1,
    item: {
      name: params.name,
      amount: params.amountInPaise,
      currency: 'INR',
      description: params.description || `${params.name} subscription plan`,
    },
  };

  const response = await fetch(`${RAZORPAY_API_BASE}/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(keyId, keySecret),
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    const errorMsg = data?.error?.description || `Failed to create plan: ${response.statusText}`;
    throw new Error(errorMsg);
  }

  return data;
}

export async function createMonthlyPlan(name: string = 'DealGuard Pro (Monthly)', amountInPaise: number = 39900) {
  return createPlan({ name, amountInPaise, period: 'monthly' });
}

export async function createYearlyPlan(name: string = 'DealGuard Pro (Yearly)', amountInPaise: number = 359900) {
  return createPlan({ name, amountInPaise, period: 'yearly' });
}
