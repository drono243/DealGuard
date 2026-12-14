import type { DbDeal } from '../types';

export interface BrandEmailPreviewContent {
  fromDisplay: string;
  replyTo: string;
  toDisplay: string;
  subject: string;
  text: string;
  html: string;
}

export function sanitizeHeaderString(value: string | null | undefined, maxLen: number = 120): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t\x00-\x1F\x7F<>";\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizePlainText(value: string | null | undefined, maxLen: number = 300): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function escapeHtmlText(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatReminderCurrency(amount: number, currency: string = 'INR'): string {
  const safeCurrency = /^[A-Z]{3}$/.test(String(currency || '').trim().toUpperCase())
    ? String(currency).trim().toUpperCase()
    : 'INR';
  const locale = safeCurrency === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${safeCurrency} ${Number.isFinite(amount) ? amount : 0}`;
  }
}

export function formatReminderDate(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return 'the agreed due date';
  const parsed = new Date(`${dateStr.trim().slice(0, 10)}T00:00:00Z`);
  if (isNaN(parsed.getTime())) return dateStr.trim().slice(0, 20);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildBrandEmailContent(params: {
  deal: Pick<
    DbDeal,
    'brand_name' | 'deal_amount' | 'currency' | 'payment_due_date' | 'deliverables' | 'reminder_config'
  >;
  creatorName: string;
  creatorEmail: string;
  fromAddress: string;
  unsubscribeUrl: string;
  reminderType?: 'payment_due_soon' | 'payment_overdue';
}): BrandEmailPreviewContent {
  const safeCreatorName = sanitizeHeaderString(params.creatorName, 80) || 'Creator';
  const safeCreatorEmail = sanitizeHeaderString(params.creatorEmail, 254);
  const safeBrandName = sanitizeHeaderString(params.deal.brand_name, 100) || 'Partner Brand';
  const safeBrandContactName = sanitizeHeaderString(
    params.deal.reminder_config?.brandContactName,
    80
  );
  const safeBrandContactEmail = sanitizeHeaderString(
    params.deal.reminder_config?.brandContactEmail,
    254
  );
  const safeFromAddr = sanitizeHeaderString(params.fromAddress, 254) || 'reminders@dealguard.app';

  const dueDateLabel = formatReminderDate(params.deal.payment_due_date);
  const amountFormatted = formatReminderCurrency(
    Number(params.deal.deal_amount || 0),
    params.deal.currency || 'INR'
  );
  const deliverablesSummary = sanitizePlainText(params.deal.deliverables, 200);
  const creatorNote = sanitizePlainText(params.deal.reminder_config?.brandReminderNote, 300);

  const greetingName = safeBrandContactName || `${safeBrandName} team`;
  const isOverdue = params.reminderType === 'payment_overdue';

  const fromDisplay = `${safeCreatorName} via DealGuard <${safeFromAddr}>`;
  const subject = sanitizeHeaderString(
    `Payment reminder: ${safeBrandName} invoice due ${dueDateLabel}`,
    180
  );

  const statusSentence = isOverdue
    ? `This is a polite follow-up regarding the invoice for ${safeBrandName}, which was due on ${dueDateLabel} and is currently past due.`
    : `This is a polite reminder regarding the upcoming invoice for ${safeBrandName}, due on ${dueDateLabel}.`;

  const plainLines: string[] = [
    `Hello ${greetingName},`,
    '',
    statusSentence,
    '',
    `Brand: ${safeBrandName}`,
    `Creator: ${safeCreatorName}`,
    `Amount: ${amountFormatted}`,
    `Due date: ${dueDateLabel}`,
  ];

  if (deliverablesSummary) {
    plainLines.push(`Deliverables: ${deliverablesSummary}`);
  }
  if (creatorNote) {
    plainLines.push('');
    plainLines.push(`Note from ${safeCreatorName}: ${creatorNote}`);
  }

  plainLines.push(
    '',
    `If you have already scheduled payment or need any updated details, please reply directly to this email (${safeCreatorEmail}).`,
    '',
    'Thank you,',
    safeCreatorName,
    safeCreatorEmail,
    '',
    '---',
    `This reminder was sent on behalf of ${safeCreatorName} using DealGuard. If you'd rather not receive these, unsubscribe here: ${params.unsubscribeUrl}`
  );

  const text = plainLines.join('\n');

  const html = [
    '<!doctype html>',
    '<html><body style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; color: #1c1917; line-height: 1.55; max-width: 560px; margin: 0 auto; padding: 24px;">',
    `<p style="margin: 0 0 16px;">Hello ${escapeHtmlText(greetingName)},</p>`,
    `<p style="margin: 0 0 16px;">${escapeHtmlText(statusSentence)}</p>`,
    '<div style="background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; padding: 16px; margin: 0 0 16px;">',
    `<p style="margin: 0 0 6px;"><strong>Brand:</strong> ${escapeHtmlText(safeBrandName)}</p>`,
    `<p style="margin: 0 0 6px;"><strong>Creator:</strong> ${escapeHtmlText(safeCreatorName)}</p>`,
    `<p style="margin: 0 0 6px;"><strong>Amount:</strong> ${escapeHtmlText(amountFormatted)}</p>`,
    `<p style="margin: 0${deliverablesSummary ? ' 0 6px' : ''};"><strong>Due date:</strong> ${escapeHtmlText(dueDateLabel)}</p>`,
    deliverablesSummary
      ? `<p style="margin: 0;"><strong>Deliverables:</strong> ${escapeHtmlText(deliverablesSummary)}</p>`
      : '',
    '</div>',
    creatorNote
      ? `<p style="margin: 0 0 16px; padding: 12px 14px; border-left: 3px solid #4f46e5; background: #fafaf9;"><strong>Note from ${escapeHtmlText(safeCreatorName)}:</strong><br />${escapeHtmlText(creatorNote).replace(/\n/g, '<br />')}</p>`
      : '',
    `<p style="margin: 0 0 16px;">If you have already scheduled payment or need any updated details, please reply directly to this email (${escapeHtmlText(safeCreatorEmail)}).</p>`,
    `<p style="margin: 0 0 24px;">Thank you,<br />${escapeHtmlText(safeCreatorName)}<br /><span style="color: #57534e; font-size: 13px;">${escapeHtmlText(safeCreatorEmail)}</span></p>`,
    '<hr style="border: none; border-top: 1px solid #e7e5e4; margin: 24px 0 16px;" />',
    `<p style="margin: 0; font-size: 12px; color: #57534e;">This reminder was sent on behalf of ${escapeHtmlText(safeCreatorName)} using DealGuard. If you'd rather not receive these, <a href="${escapeHtmlText(params.unsubscribeUrl)}" style="color: #4f46e5;">unsubscribe here</a>.</p>`,
    '</body></html>',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    fromDisplay,
    replyTo: safeCreatorEmail,
    toDisplay: safeBrandContactEmail,
    subject,
    text,
    html,
  };
}
