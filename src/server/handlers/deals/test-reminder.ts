import {
  hydrateDeal,
  isValidSingleEmail,
  normalizeBrandContactName,
  normalizeBrandReminderNote,
} from '../../../lib/dealLifecycle.js';
import {
  InvalidJsonError,
  PayloadTooLargeError,
  parseJsonBody,
  sendJson,
} from '../../apiUtils.js';
import {
  buildBrandReminderEmail,
  buildCreatorReminderEmail,
  getEmailProviderConfig,
  sendEmailViaResend,
} from '../../emailService.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';
import { getSubscriptionStatus, SubscriptionServiceError } from '../../subscriptionService.js';
import { authenticateRequest, getSupabaseAdmin, isServerSupabaseConfigured } from '../../supabaseAdmin.js';
import type { DbDeal } from '../../../types.js';

export interface TestReminderDeps {
  authenticateRequest?: (authHeader?: string | string[] | null) => Promise<any>;
  getSubscriptionStatus?: (userId: string) => Promise<{ isPremium: boolean }>;
  isSupabaseConfigured?: () => boolean;
  getSupabaseAdmin?: () => any;
  getEmailProviderConfig?: () => ReturnType<typeof getEmailProviderConfig>;
  sendEmail?: (payload: any) => Promise<{ id: string }>;
  unsubscribeSecret?: string;
}

let testDeps: TestReminderDeps | null = null;

export function setTestReminderDepsForTesting(deps: TestReminderDeps | null): void {
  testDeps = deps;
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (await enforceRateLimit(req, res, clientIp, { limit: 15, windowMs: 600000, prefix: 'test-reminder-ip' })) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const authFn = testDeps?.authenticateRequest || authenticateRequest;
    const user = await authFn(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    // Same rate limit for both "Send me a test email" and "Send brand email preview to me"
    if (await enforceRateLimit(req, res, user.id, { limit: 5, windowMs: 600000, prefix: 'test-reminder-user' })) {
      return;
    }

    const getSubFn = testDeps?.getSubscriptionStatus || getSubscriptionStatus;
    const subStatus = await getSubFn(user.id);
    if (!subStatus?.isPremium) {
      return sendJson(res, 403, {
        error: 'An active DealGuard Pro trial or subscription is required for automated email reminders.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
    }

    const creatorEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!isValidSingleEmail(creatorEmail)) {
      return sendJson(res, 400, {
        error: 'Your account does not have a valid email address to send a test email to.',
      });
    }

    const providerCfg = (testDeps?.getEmailProviderConfig || getEmailProviderConfig)();
    if (!providerCfg.configured) {
      return sendJson(res, 503, {
        error: 'Email reminder service is not configured on the server yet (missing RESEND_API_KEY or EMAIL_FROM).',
        code: 'EMAIL_NOT_CONFIGURED',
      });
    }

    const body = await parseJsonBody(req, 64 * 1024);
    const variant = body?.variant === 'brand_preview' ? 'brand_preview' : 'creator';
    const dealId = typeof body?.dealId === 'string' ? body.dealId.trim() : '';

    const todayStr = new Date().toISOString().split('T')[0];
    let deal: DbDeal | null = null;

    const isSupConfigured = (testDeps?.isSupabaseConfigured || isServerSupabaseConfigured)();
    if (dealId && isSupConfigured) {
      const db = (testDeps?.getSupabaseAdmin || getSupabaseAdmin)();
      const { data, error } = await db
        .from('deals')
        .select('*')
        .eq('id', dealId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        return sendJson(res, 500, { error: 'Failed to load deal details.' });
      }
      if (!data) {
        return sendJson(res, 404, { error: 'Deal not found.' });
      }
      deal = hydrateDeal(data as DbDeal, todayStr);
    } else if (body?.dealPreview && typeof body.dealPreview === 'object') {
      const p = body.dealPreview;
      deal = hydrateDeal(
        {
          id: dealId || 'preview-deal',
          user_id: user.id,
          brand_name: typeof p.brand_name === 'string' && p.brand_name.trim() ? p.brand_name.trim().slice(0, 120) : 'Sample Brand',
          deal_amount: Number.isFinite(Number(p.deal_amount)) ? Number(p.deal_amount) : 25000,
          currency: typeof p.currency === 'string' && /^[A-Z]{3}$/i.test(p.currency.trim()) ? p.currency.trim().toUpperCase() : 'INR',
          deliverables: typeof p.deliverables === 'string' ? p.deliverables.slice(0, 500) : '1 Instagram Reel + 2 Stories',
          payment_due_date: typeof p.payment_due_date === 'string' && p.payment_due_date ? p.payment_due_date : todayStr,
          payment_status: p.payment_status === 'overdue' ? 'overdue' : 'pending',
          usage_type: 'none',
          deal_status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          reminder_config: {
            enabled: true,
            timingPreset: '3_days_before',
            deliveryMethod: 'in_app_email_draft',
            frequency: 'every_3_days',
            mode: 'auto_email',
            emailBrandContact: true,
            brandContactName: normalizeBrandContactName(p.brandContactName),
            brandContactEmail: isValidSingleEmail(p.brandContactEmail)
              ? String(p.brandContactEmail).trim().toLowerCase()
              : creatorEmail,
            brandConsentConfirmed: true,
            brandReminderNote: normalizeBrandReminderNote(p.brandReminderNote),
          },
        } as DbDeal,
        todayStr
      );
    } else {
      return sendJson(res, 400, { error: 'Deal ID or preview payload is required.' });
    }

    const creatorName =
      (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
      (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
      creatorEmail.split('@')[0] ||
      'Creator';

    const sendFn =
      testDeps?.sendEmail ||
      ((payload: any) => sendEmailViaResend(payload, { apiKey: providerCfg.resendApiKey }));

    if (variant === 'brand_preview') {
      // For preview safety, ensure a valid target for unsubscribe token generation while NEVER emailing the brand!
      const previewDeal: DbDeal = {
        ...deal,
        reminder_config: {
          ...(deal.reminder_config || ({} as any)),
          brandContactEmail: isValidSingleEmail(deal.reminder_config?.brandContactEmail)
            ? deal.reminder_config!.brandContactEmail
            : creatorEmail,
        },
      };

      const previewPayload = buildBrandReminderEmail({
        deal: previewDeal,
        reminderType: deal.payment_status === 'overdue' ? 'payment_overdue' : 'payment_due_soon',
        creatorName,
        creatorEmail,
        fromAddress: providerCfg.fromAddress,
        appUrl: providerCfg.appUrl,
        unsubscribeSecret: testDeps?.unsubscribeSecret,
        // STRICT GUARANTEE: Always deliver preview ONLY to the logged-in creator's email
        overrideRecipientEmail: creatorEmail,
      });

      const result = await sendFn(previewPayload);
      return sendJson(res, 200, {
        sent: true,
        variant: 'brand_preview',
        deliveredTo: creatorEmail,
        messageId: result.id,
      });
    }

    const brandLabel =
      deal.reminder_config?.emailBrandContact && deal.reminder_config?.brandConsentConfirmed
        ? deal.reminder_config.brandContactName?.trim() ||
          deal.reminder_config.brandContactEmail?.trim() ||
          null
        : null;

    const creatorPayload = buildCreatorReminderEmail({
      deal,
      reminderType: deal.payment_status === 'overdue' ? 'payment_overdue' : 'payment_due_soon',
      creatorName,
      creatorEmail,
      fromAddress: providerCfg.fromAddress,
      alsoEmailedBrandLabel: brandLabel,
      appUrl: providerCfg.appUrl,
    });

    const result = await sendFn(creatorPayload);
    return sendJson(res, 200, {
      sent: true,
      variant: 'creator',
      deliveredTo: creatorEmail,
      messageId: result.id,
    });
  } catch (err: any) {
    if (err instanceof PayloadTooLargeError || err instanceof InvalidJsonError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    if (err instanceof SubscriptionServiceError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    console.error('[DealGuard Test Reminder Error]:', err?.message || 'unknown');
    return sendJson(res, err?.status || 500, {
      error: err?.message || 'Failed to send test reminder email.',
    });
  }
}
