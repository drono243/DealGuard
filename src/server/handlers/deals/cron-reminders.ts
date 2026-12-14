import crypto from 'node:crypto';
import { sendJson } from '../../apiUtils.js';
import { runAutomatedReminders } from '../../reminderRunner.js';

function timingSafeSecretMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader?.('Allow', 'GET, POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const cronSecret = (process.env.CRON_SECRET || '').replace(/^CRON_SECRET\s*=\s*/i, '').replace(/^["']+|["']+$/g, '').trim();
    if (!cronSecret) {
      return sendJson(res, 503, {
        error: 'Cron secret is not configured on the server.',
        code: 'CRON_NOT_CONFIGURED',
      });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const rawAuth = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    const match = typeof rawAuth === 'string' ? rawAuth.trim().match(/^Bearer\s+(.+)$/i) : null;
    const providedToken = match?.[1]?.trim() || '';

    if (!providedToken || !timingSafeSecretMatch(providedToken, cronSecret)) {
      return sendJson(res, 401, { error: 'Unauthorized cron invocation.' });
    }

    const summary = await runAutomatedReminders();
    return sendJson(res, 200, summary);
  } catch (err: any) {
    console.error('[DealGuard Cron Error]:', err?.message || 'unknown');
    return sendJson(res, 500, {
      error: 'Failed to process scheduled email reminders.',
    });
  }
}
