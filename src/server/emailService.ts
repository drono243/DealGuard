import crypto from 'node:crypto';
import {
  buildBrandEmailContent,
  escapeHtmlText,
  formatReminderCurrency,
  formatReminderDate,
  sanitizeHeaderString,
  sanitizePlainText,
} from '../lib/brandEmailPreview.js';
import { isValidSingleEmail } from '../lib/dealLifecycle.js';
import type { DbDeal } from '../types.js';

export type ReminderType =
  | 'payment_due_soon'
  | 'payment_overdue'
  | 'usage_expiring'
  | 'follow_up';

export interface OutboundEmailPayload {
  from: string;
  to: string[];
  reply_to?: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
}

export class EmailDeliveryError extends Error {
  status: number;
  code: string;
  permanent: boolean;

  constructor(message: string, opts: { status?: number; code?: string; permanent?: boolean } = {}) {
    super(message);
    this.name = 'EmailDeliveryError';
    this.status = opts.status ?? 500;
    this.code = opts.code ?? 'EMAIL_SEND_FAILED';
    this.permanent = Boolean(opts.permanent);
  }
}

let ephemeralFallbackSecret: string | null = null;

function stripWrappingQuotesAndPrefix(raw: string | undefined, varNames: string[]): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (varNames.length > 0) {
    const prefixRegex = new RegExp(`^(?:${varNames.join('|')})\\s*=\\s*`, 'i');
    cleaned = cleaned.replace(prefixRegex, '').trim();
  }
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  return cleaned;
}

export function extractEmailAddress(rawFrom?: string): string {
  const cleaned = stripWrappingQuotesAndPrefix(rawFrom, ['EMAIL_FROM']).replace(/[\r\n\0]/g, '');
  if (!cleaned) return '';
  const angleMatch = cleaned.match(/<([^<>]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : cleaned).trim().toLowerCase();
  return isValidSingleEmail(candidate) ? candidate : '';
}

export function getEmailProviderConfig(): {
  resendApiKey: string;
  fromAddress: string;
  appUrl: string;
  configured: boolean;
} {
  const resendApiKey = stripWrappingQuotesAndPrefix(process.env.RESEND_API_KEY, ['RESEND_API_KEY']);
  const fromAddress = extractEmailAddress(process.env.EMAIL_FROM);
  const rawAppUrl = stripWrappingQuotesAndPrefix(process.env.APP_URL, ['APP_URL']);
  let appUrl = 'https://dealguard-livid.vercel.app';
  if (rawAppUrl) {
    try {
      const parsed = new URL(rawAppUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        appUrl = parsed.origin;
      }
    } catch {
      // keep safe default
    }
  }

  return {
    resendApiKey,
    fromAddress,
    appUrl,
    configured: Boolean(resendApiKey && fromAddress),
  };
}

export function getUnsubscribeSigningSecret(): string {
  const unsub = stripWrappingQuotesAndPrefix(process.env.UNSUBSCRIBE_SECRET, ['UNSUBSCRIBE_SECRET']);
  if (unsub) return unsub;
  const cron = stripWrappingQuotesAndPrefix(process.env.CRON_SECRET, ['CRON_SECRET']);
  if (cron) return cron;

  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    return '';
  }

  if (!ephemeralFallbackSecret) {
    ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralFallbackSecret;
}

export function createUnsubscribeToken(rawEmail: string, secretOverride?: string): string {
  if (!isValidSingleEmail(rawEmail)) {
    throw new Error('Cannot sign unsubscribe token for an invalid email address.');
  }
  const secret = secretOverride || getUnsubscribeSigningSecret();
  if (!secret) {
    throw new Error('UNSUBSCRIBE_SECRET or CRON_SECRET is required to generate unsubscribe links.');
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  const payload = Buffer.from(normalizedEmail, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(
  token: string | undefined | null,
  secretOverride?: string
): { valid: boolean; email: string | null } {
  if (!token || typeof token !== 'string') {
    return { valid: false, email: null };
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, email: null };
  }

  const [payload, providedSig] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(providedSig)) {
    return { valid: false, email: null };
  }

  const secret = secretOverride || getUnsubscribeSigningSecret();
  if (!secret) {
    return { valid: false, email: null };
  }

  let providedDigest: Buffer;
  try {
    providedDigest = Buffer.from(providedSig, 'base64url');
  } catch {
    return { valid: false, email: null };
  }

  const expectedDigest = crypto.createHmac('sha256', secret).update(payload).digest();
  if (providedDigest.length !== expectedDigest.length) {
    return { valid: false, email: null };
  }

  if (!crypto.timingSafeEqual(providedDigest, expectedDigest)) {
    return { valid: false, email: null };
  }

  let decodedEmail = '';
  try {
    decodedEmail = Buffer.from(payload, 'base64url').toString('utf8').trim().toLowerCase();
  } catch {
    return { valid: false, email: null };
  }

  if (!isValidSingleEmail(decodedEmail)) {
    return { valid: false, email: null };
  }

  return { valid: true, email: decodedEmail };
}

export function buildUnsubscribeUrl(
  brandEmail: string,
  appUrlOverride?: string,
  secretOverride?: string
): string {
  const cfg = getEmailProviderConfig();
  const baseUrl = (appUrlOverride || cfg.appUrl).replace(/\/+$/, '');
  const token = createUnsubscribeToken(brandEmail, secretOverride);
  return `${baseUrl}/api/deals/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function hashEmailForLog(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 12);
}

export function buildCreatorReminderEmail(params: {
  deal: DbDeal;
  reminderType: ReminderType;
  creatorName: string;
  creatorEmail: string;
  fromAddress: string;
  alsoEmailedBrandLabel?: string | null;
  appUrl?: string;
}): OutboundEmailPayload {
  if (!isValidSingleEmail(params.creatorEmail)) {
    throw new Error('Creator email address is invalid.');
  }

  const cfg = getEmailProviderConfig();
  const safeFromAddr = extractEmailAddress(params.fromAddress) || cfg.fromAddress || 'reminders@dealguard.app';
  const safeCreatorName = sanitizeHeaderString(params.creatorName, 80) || 'Creator';
  const safeBrand = sanitizeHeaderString(params.deal.brand_name, 100) || 'Brand Partner';
  const amountFormatted = formatReminderCurrency(
    Number(params.deal.deal_amount || 0),
    params.deal.currency || 'INR'
  );
  const dueDateLabel = formatReminderDate(params.deal.payment_due_date);
  const usageEndLabel = formatReminderDate(params.deal.usage_end_date);
  const followUpLabel = formatReminderDate(params.deal.follow_up_date);
  const deliverables = sanitizePlainText(params.deal.deliverables, 220);
  const dealUrl = `${(params.appUrl || cfg.appUrl).replace(/\/+$/, '')}/app/deals/${encodeURIComponent(params.deal.id)}`;

  let subject = '';
  let headline = '';
  let detailLine = '';

  switch (params.reminderType) {
    case 'payment_overdue':
      subject = sanitizeHeaderString(`Overdue invoice reminder: ${safeBrand} (${amountFormatted})`, 180);
      headline = `Payment for ${safeBrand} (${amountFormatted}) is overdue.`;
      detailLine = `Due date: ${dueDateLabel}`;
      break;
    case 'usage_expiring':
      subject = sanitizeHeaderString(`Usage rights expiring soon: ${safeBrand}`, 180);
      headline = `Usage rights window for ${safeBrand} ends on ${usageEndLabel}.`;
      detailLine = `License type: ${sanitizePlainText(String(params.deal.usage_type || '').replace(/_/g, ' '), 60)}`;
      break;
    case 'follow_up':
      subject = sanitizeHeaderString(`Follow-up due: ${safeBrand}`, 180);
      headline = `Scheduled check-in for ${safeBrand} (${amountFormatted}) is due.`;
      detailLine = `Follow-up date: ${followUpLabel}`;
      break;
    case 'payment_due_soon':
    default:
      subject = sanitizeHeaderString(`Upcoming invoice reminder: ${safeBrand} (${amountFormatted})`, 180);
      headline = `Payment for ${safeBrand} (${amountFormatted}) is due on ${dueDateLabel}.`;
      detailLine = `Due date: ${dueDateLabel}`;
      break;
  }

  const brandAlsoLine = params.alsoEmailedBrandLabel
    ? `We also sent a reminder to ${sanitizeHeaderString(params.alsoEmailedBrandLabel, 120)}.`
    : '';

  const textLines: string[] = [
    `Hi ${safeCreatorName},`,
    '',
    headline,
    detailLine,
  ];
  if (deliverables) {
    textLines.push(`Deliverables: ${deliverables}`);
  }
  if (brandAlsoLine) {
    textLines.push('');
    textLines.push(brandAlsoLine);
  }
  textLines.push('', `Review this deal in DealGuard: ${dealUrl}`, '', '— DealGuard');

  const html = [
    '<!doctype html>',
    '<html><body style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; color: #1c1917; line-height: 1.55; max-width: 560px; margin: 0 auto; padding: 24px;">',
    `<p style="margin: 0 0 14px;">Hi ${escapeHtmlText(safeCreatorName)},</p>`,
    `<p style="margin: 0 0 14px; font-weight: 600;">${escapeHtmlText(headline)}</p>`,
    '<div style="background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; padding: 14px; margin: 0 0 16px;">',
    `<p style="margin: 0 0 6px;">${escapeHtmlText(detailLine)}</p>`,
    deliverables
      ? `<p style="margin: 0;"><strong>Deliverables:</strong> ${escapeHtmlText(deliverables)}</p>`
      : '',
    '</div>',
    brandAlsoLine
      ? `<p style="margin: 0 0 16px; color: #4338ca;">${escapeHtmlText(brandAlsoLine)}</p>`
      : '',
    `<p style="margin: 0 0 20px;"><a href="${escapeHtmlText(dealUrl)}" style="color: #4f46e5;">Open deal in DealGuard</a></p>`,
    '<p style="margin: 0; font-size: 12px; color: #57534e;">Sent automatically by DealGuard based on your deal reminder settings.</p>',
    '</body></html>',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    from: `DealGuard <${safeFromAddr}>`,
    to: [params.creatorEmail.trim().toLowerCase()],
    subject,
    text: textLines.join('\n'),
    html,
  };
}

export function buildBrandReminderEmail(params: {
  deal: DbDeal;
  reminderType: 'payment_due_soon' | 'payment_overdue';
  creatorName: string;
  creatorEmail: string;
  fromAddress: string;
  appUrl?: string;
  unsubscribeSecret?: string;
  overrideRecipientEmail?: string;
}): OutboundEmailPayload {
  if (params.reminderType !== 'payment_due_soon' && params.reminderType !== 'payment_overdue') {
    throw new Error('Brand contacts may only receive payment reminder types.');
  }

  const brandEmail = params.deal.reminder_config?.brandContactEmail || '';
  if (!isValidSingleEmail(brandEmail)) {
    throw new Error('Brand contact email address is invalid.');
  }
  if (!isValidSingleEmail(params.creatorEmail)) {
    throw new Error('Creator reply-to email address is invalid.');
  }

  const safeFromAddr = extractEmailAddress(params.fromAddress);
  if (!safeFromAddr) {
    throw new Error('EMAIL_FROM must be a verified email address.');
  }

  const recipientEmail = params.overrideRecipientEmail
    ? params.overrideRecipientEmail.trim().toLowerCase()
    : brandEmail.trim().toLowerCase();

  if (!isValidSingleEmail(recipientEmail)) {
    throw new Error('Target recipient email address is invalid.');
  }

  const unsubscribeUrl = buildUnsubscribeUrl(
    brandEmail.trim().toLowerCase(),
    params.appUrl,
    params.unsubscribeSecret
  );

  const preview = buildBrandEmailContent({
    deal: params.deal,
    creatorName: params.creatorName,
    creatorEmail: params.creatorEmail.trim().toLowerCase(),
    fromAddress: safeFromAddr,
    unsubscribeUrl,
    reminderType: params.reminderType,
  });

  return {
    from: preview.fromDisplay,
    to: [recipientEmail],
    reply_to: preview.replyTo,
    subject: preview.subject,
    text: preview.text,
    html: preview.html,
    headers: {
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}

export async function sendEmailViaResend(
  payload: OutboundEmailPayload,
  opts: { apiKey?: string; fetchImpl?: typeof fetch } = {}
): Promise<{ id: string }> {
  const cfg = getEmailProviderConfig();
  const apiKey = opts.apiKey || cfg.resendApiKey;
  if (!apiKey) {
    throw new EmailDeliveryError('RESEND_API_KEY is not configured on the server.', {
      status: 503,
      code: 'EMAIL_NOT_CONFIGURED',
      permanent: false,
    });
  }

  // Strictly guarantee no cc or bcc are ever sent
  const cleanPayload: Record<string, unknown> = {
    from: payload.from,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  };
  if (payload.reply_to) {
    cleanPayload.reply_to = payload.reply_to;
  }
  if (payload.headers && Object.keys(payload.headers).length > 0) {
    cleanPayload.headers = payload.headers;
  }

  const fetchFn = opts.fetchImpl || fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cleanPayload),
      signal: controller.signal,
    });

    const json: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = typeof json?.message === 'string' ? json.message : `Resend HTTP ${response.status}`;
      const lower = msg.toLowerCase();
      const permanent =
        response.status === 400 ||
        response.status === 422 ||
        lower.includes('bounce') ||
        lower.includes('suppressed') ||
        lower.includes('invalid') ||
        lower.includes('rejected');

      throw new EmailDeliveryError(msg, {
        status: response.status,
        code: typeof json?.name === 'string' ? json.name : 'RESEND_ERROR',
        permanent,
      });
    }

    return { id: typeof json?.id === 'string' ? json.id : 'sent' };
  } catch (err: any) {
    if (err instanceof EmailDeliveryError) {
      throw err;
    }
    throw new EmailDeliveryError(err?.message || 'Network error calling email provider.', {
      status: 503,
      code: 'EMAIL_NETWORK_ERROR',
      permanent: false,
    });
  } finally {
    clearTimeout(timeout);
  }
}
