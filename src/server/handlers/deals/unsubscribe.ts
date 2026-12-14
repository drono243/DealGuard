import { escapeHtmlText } from '../../../lib/brandEmailPreview.js';
import { verifyUnsubscribeToken } from '../../emailService.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';
import { getSupabaseAdmin, isServerSupabaseConfigured } from '../../supabaseAdmin.js';

export interface UnsubscribeDeps {
  isSupabaseConfigured?: () => boolean;
  getSupabaseAdmin?: () => any;
  unsubscribeSecret?: string;
}

let testDeps: UnsubscribeDeps | null = null;

export function setUnsubscribeDepsForTesting(deps: UnsubscribeDeps | null): void {
  testDeps = deps;
}

function sendHtml(res: any, statusCode: number, html: string) {
  try {
    res.setHeader?.('Content-Type', 'text/html; charset=utf-8');
    res.setHeader?.('Cache-Control', 'private, no-store');
    res.setHeader?.('X-Content-Type-Options', 'nosniff');
    res.setHeader?.('X-Frame-Options', 'DENY');
    res.setHeader?.('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  } catch {
    // ignore
  }

  if (typeof res.status === 'function' && typeof res.send === 'function') {
    return res.status(statusCode).send(html);
  }
  res.statusCode = statusCode;
  if (typeof res.end === 'function') {
    return res.end(html);
  }
  return html;
}

function renderMinimalHtmlPage(title: string, heading: string, message: string): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<title>${escapeHtmlText(title)}</title>`,
    '</head>',
    '<body>',
    '<main>',
    `<h1>${escapeHtmlText(heading)}</h1>`,
    `<p>${escapeHtmlText(message)}</p>`,
    '</main>',
    '</body>',
    '</html>',
  ].join('');
}

function extractTokenFromReq(req: any): string {
  const qToken = req?.query?.token;
  if (typeof qToken === 'string' && qToken.trim()) {
    return qToken.trim();
  }
  if (Array.isArray(qToken) && typeof qToken[0] === 'string' && qToken[0].trim()) {
    return qToken[0].trim();
  }

  try {
    const rawUrl = typeof req?.url === 'string' ? req.url : '';
    if (rawUrl) {
      const parsed = new URL(rawUrl, 'http://localhost');
      const t = parsed.searchParams.get('token');
      if (t) return t.trim();
    }
  } catch {
    // ignore
  }

  if (typeof req?.body?.token === 'string' && req.body.token.trim()) {
    return req.body.token.trim();
  }

  return '';
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader?.('Allow', 'GET, POST');
      return sendHtml(
        res,
        405,
        renderMinimalHtmlPage('Method Not Allowed', 'Method Not Allowed', 'Use GET or POST to unsubscribe.')
      );
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 60, windowMs: 60000, prefix: 'deals-unsub-ip' })) {
      return;
    }

    const token = extractTokenFromReq(req);
    const verified = verifyUnsubscribeToken(token, testDeps?.unsubscribeSecret);

    if (!verified.valid || !verified.email) {
      return sendHtml(
        res,
        400,
        renderMinimalHtmlPage(
          'Invalid Unsubscribe Link',
          'Invalid or expired unsubscribe link',
          'We could not verify this unsubscribe link. Please check the link from your email and try again.'
        )
      );
    }

    const isConfiguredFn = testDeps?.isSupabaseConfigured || isServerSupabaseConfigured;
    if (!isConfiguredFn()) {
      return sendHtml(
        res,
        503,
        renderMinimalHtmlPage(
          'Service Unavailable',
          'Unsubscribe service unavailable',
          'The unsubscribe service is temporarily unavailable. Please try again later.'
        )
      );
    }

    const db = (testDeps?.getSupabaseAdmin || getSupabaseAdmin)();
    const { error } = await db.from('email_suppression').upsert(
      {
        email: verified.email,
        reason: 'unsubscribed',
      },
      { onConflict: 'email' }
    );

    if (error) {
      console.error('[DealGuard Unsubscribe] DB error code:', error.code || 'unknown');
      return sendHtml(
        res,
        500,
        renderMinimalHtmlPage(
          'Unsubscribe Error',
          'Could not complete unsubscribe',
          'We encountered an error saving your preference. Please try again shortly.'
        )
      );
    }

    return sendHtml(
      res,
      200,
      renderMinimalHtmlPage(
        'Unsubscribed — DealGuard',
        'You have been unsubscribed',
        `${verified.email} will no longer receive DealGuard brand payment reminder emails.`
      )
    );
  } catch (err: any) {
    console.error('[DealGuard Unsubscribe] Unexpected error:', err?.message || 'unknown');
    return sendHtml(
      res,
      500,
      renderMinimalHtmlPage(
        'Unsubscribe Error',
        'Could not complete unsubscribe',
        'An unexpected error occurred while processing your request.'
      )
    );
  }
}
