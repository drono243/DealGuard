import { getServerSupabaseConfig } from '../../supabaseAdmin.js';
import { sendJson } from '../../apiUtils.js';
import { enforceRateLimit, getClientIp } from '../../rateLimiter.js';
import { normalizeProxyPath } from '../../../lib/authHelpers.js';

function resolveAppOrigin(req: any): string {
  const rawHostHeader = req?.headers?.['x-forwarded-host'] ?? req?.headers?.['host'];
  const rawHost = Array.isArray(rawHostHeader) ? rawHostHeader[0] : rawHostHeader;
  if (typeof rawHost === 'string') {
    const host = rawHost.split(',')[0].trim();
    if (host && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(host)) {
      const rawProtoHeader = req?.headers?.['x-forwarded-proto'];
      const rawProto = Array.isArray(rawProtoHeader) ? rawProtoHeader[0] : rawProtoHeader;
      const protoCandidate =
        typeof rawProto === 'string' ? rawProto.split(',')[0].trim().toLowerCase() : '';
      const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
      const proto =
        protoCandidate === 'http' || protoCandidate === 'https'
          ? protoCandidate
          : isLocal
          ? 'http'
          : 'https';
      return `${proto}://${host}`;
    }
  }

  const appUrl = (process.env.APP_URL || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  return '';
}

/**
 * Returns ONLY public Supabase client initialization settings (`url` + `anonKey`).
 * Never exposes `SUPABASE_SERVICE_ROLE_KEY` or any private credentials.
 * When `SUPABASE_PROXY_PATH` is set (e.g. "/sb"), returns the same-origin proxy URL
 * so browser traffic stays on the app origin.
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

  const proxyPath = normalizeProxyPath(process.env.SUPABASE_PROXY_PATH);
  const appOrigin = proxyPath ? resolveAppOrigin(req) : '';
  const publicUrl = proxyPath && appOrigin ? `${appOrigin}${proxyPath}` : cfg.url;

  return sendJson(res, 200, {
    configured: true,
    url: publicUrl,
    anonKey: cfg.anonKey,
  });
}
