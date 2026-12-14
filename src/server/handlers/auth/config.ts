import { getServerSupabaseConfig } from '../../supabaseAdmin.js';
import { sendJson } from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';

/**
 * Returns ONLY public Supabase client initialization settings (`url` + `anonKey`).
 * Never exposes `SUPABASE_SERVICE_ROLE_KEY` or any private credentials.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader?.('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req);
  if (await enforceRateLimit(req, res, clientIp, { limit: 120, windowMs: 60000, prefix: 'auth-config-ip' })) {
    return;
  }

  const cfg = getServerSupabaseConfig();
  const hasValidUrl = Boolean(cfg.url && cfg.url !== 'https://your-project-id.supabase.co');
  const hasValidAnon = Boolean(
    cfg.anonKey &&
      cfg.anonKey !== 'your-anon-public-key' &&
      cfg.anonKey !== cfg.serviceRoleKey
  );

  if (!hasValidUrl || !hasValidAnon) {
    return sendJson(res, 200, {
      configured: false,
    });
  }

  return sendJson(res, 200, {
    configured: true,
    url: cfg.url,
    anonKey: cfg.anonKey,
  });
}
