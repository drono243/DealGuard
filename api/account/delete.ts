import {
  authenticateRequest,
  getSupabaseAdmin,
  isProductionRuntime,
  isServerSupabaseConfigured,
} from '../../src/server/supabaseAdmin.js';
import { cancelRazorpaySubscription } from '../../src/server/razorpayClient.js';
import {
  InvalidJsonError,
  PayloadTooLargeError,
  parseJsonBody,
  sendJson,
} from '../../src/server/apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../src/server/rateLimiter.js';

export interface AccountDeleteDeps {
  authenticateRequest: typeof authenticateRequest;
  getSupabaseAdmin: typeof getSupabaseAdmin;
  isSupabaseConfigured: () => boolean;
  isProduction: () => boolean;
  cancelRazorpaySubscription: typeof cancelRazorpaySubscription;
  enforceRateLimit: typeof enforceRateLimit;
}

const defaultDeps: AccountDeleteDeps = {
  authenticateRequest,
  getSupabaseAdmin,
  isSupabaseConfigured: isServerSupabaseConfigured,
  isProduction: isProductionRuntime,
  cancelRazorpaySubscription,
  enforceRateLimit,
};

let activeDeps: AccountDeleteDeps = { ...defaultDeps };

export function setAccountDeleteDepsForTesting(
  overrides: Partial<AccountDeleteDeps> | null
): void {
  activeDeps = overrides ? { ...defaultDeps, ...overrides } : { ...defaultDeps };
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method !== 'POST') {
      res.setHeader?.('Allow', 'POST');
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    const clientIp = getClientIp(req);
    if (
      await activeDeps.enforceRateLimit(req, res, clientIp, {
        limit: 15,
        windowMs: 60000,
        prefix: 'account-delete-ip',
      })
    ) {
      return;
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const user = await activeDeps.authenticateRequest(authHeader);

    if (!user) {
      return sendJson(res, 401, { error: 'Authentication required. Please log in.' });
    }

    if (
      await activeDeps.enforceRateLimit(req, res, user.id, {
        limit: 5,
        windowMs: 60000,
        prefix: 'account-delete',
      })
    ) {
      return;
    }

    const body = await parseJsonBody(req, 32 * 1024);
    if (body?.confirmation !== 'DELETE') {
      return sendJson(res, 400, {
        error: 'Please type DELETE to confirm permanent account deletion.',
        code: 'CONFIRMATION_REQUIRED',
      });
    }

    if (activeDeps.isProduction() && !activeDeps.isSupabaseConfigured()) {
      return sendJson(res, 503, {
        error: 'Account deletion service is temporarily unavailable.',
        code: 'CONFIG_MISSING',
      });
    }

    if (!activeDeps.isSupabaseConfigured()) {
      // Local unconfigured sandbox mode: client clears localStorage upon 200 OK
      return sendJson(res, 200, {
        deleted: true,
        message: 'Local sandbox account records cleared.',
      });
    }

    const db = activeDeps.getSupabaseAdmin();

    // 1. Cancel any active Razorpay recurring mandate immediately before deleting DB records
    const { data: existingSub, error: subReadErr } = await db
      .from('subscriptions')
      .select('razorpay_subscription_id, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (subReadErr) {
      return sendJson(res, 503, {
        error: 'Unable to verify active billing records before deletion. Please try again.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    const subId = existingSub?.razorpay_subscription_id;
    const shouldCancelRzp =
      Boolean(subId) &&
      !['cancelled', 'completed', 'expired'].includes(String(existingSub?.status || '').toLowerCase());

    if (shouldCancelRzp && subId) {
      try {
        await activeDeps.cancelRazorpaySubscription(subId, false);
      } catch (rzpErr: any) {
        const msg = String(rzpErr?.message || '').toLowerCase();
        if (!msg.includes('already') && !msg.includes('cancelled') && !msg.includes('not found')) {
          return sendJson(res, 503, {
            error:
              'Could not cancel your active payment mandate before deletion. Please cancel your subscription or try again shortly.',
            code: 'PROVIDER_UNAVAILABLE',
          });
        }
      }
    }

    // 2. Delete user-owned domain tables first (explicit defense-in-depth alongside ON DELETE CASCADE)
    const { error: dealsDelErr } = await db.from('deals').delete().eq('user_id', user.id);
    if (dealsDelErr) {
      return sendJson(res, 503, {
        error: 'Failed to delete deal records. Please retry.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    const { error: subDelErr } = await db.from('subscriptions').delete().eq('user_id', user.id);
    if (subDelErr) {
      return sendJson(res, 503, {
        error: 'Failed to delete subscription record. Please retry.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    const { error: profDelErr } = await db.from('profiles').delete().eq('user_id', user.id);
    if (profDelErr) {
      return sendJson(res, 503, {
        error: 'Failed to delete profile record. Please retry.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    // 3. Delete Supabase Auth identity permanently
    const { error: authDelErr } = await db.auth.admin.deleteUser(user.id);
    if (authDelErr) {
      return sendJson(res, 503, {
        error: 'Your data records were removed, but auth account removal failed. Please retry.',
        code: 'AUTH_DELETE_FAILED',
      });
    }

    return sendJson(res, 200, {
      deleted: true,
      message: 'Your DealGuard account and associated data have been permanently deleted.',
    });
  } catch (error: any) {
    if (error instanceof PayloadTooLargeError || error instanceof InvalidJsonError) {
      return sendJson(res, error.status, { error: error.message, code: error.code });
    }
    console.error('[DealGuard API Error: /api/account/delete]:', error?.message || error);
    return sendJson(res, 500, { error: 'Failed to process account deletion request.' });
  }
}
