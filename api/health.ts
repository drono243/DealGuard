import { sendJson } from '../src/server/apiUtils.js';
import { getServerSupabaseConfig } from '../src/server/supabaseAdmin.js';
import { enforceRateLimit, getClientIp } from '../src/server/rateLimiter.js';

function getQueryCheckParam(req: any): string | undefined {
  if (req.query && typeof req.query.check === 'string') {
    return req.query.check;
  }
  try {
    const rawUrl = typeof req.url === 'string' ? req.url : '';
    const parsed = new URL(rawUrl, 'http://localhost');
    return parsed.searchParams.get('check') || undefined;
  } catch {
    return undefined;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method && req.method !== 'GET') {
    res.setHeader?.('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    res.setHeader?.('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  } catch {}

  const checkMode = getQueryCheckParam(req);

  if (checkMode !== 'auth') {
    return sendJson(res, 200, {
      status: 'ok',
      service: 'DealGuard Subscription API',
      timestamp: new Date().toISOString(),
    });
  }

  // Rate limit auth health probes per IP
  const clientIp = getClientIp(req);
  if (await enforceRateLimit(req, res, clientIp, { limit: 60, windowMs: 60000, prefix: 'auth-health' })) {
    return;
  }

  const cfg = getServerSupabaseConfig();
  if (!cfg.configured) {
    return sendJson(res, 503, {
      ok: false,
      code: 'NOT_CONFIGURED',
    });
  }

  const probeKey = cfg.anonKey || cfg.serviceRoleKey;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const headers: Record<string, string> = {};
    if (probeKey) {
      headers['apikey'] = probeKey;
    }

    const response = await fetch(`${cfg.url}/auth/v1/health`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (response.ok) {
      return sendJson(res, 200, {
        ok: true,
        code: 'HEALTHY',
        httpStatus: response.status,
      });
    }

    if ([521, 502, 503, 504].includes(response.status)) {
      return sendJson(res, 503, {
        ok: false,
        code: 'ORIGIN_DOWN',
        httpStatus: response.status,
      });
    }

    return sendJson(res, 503, {
      ok: false,
      code: 'AUTH_ERROR',
      httpStatus: response.status,
    });
  } catch (err: any) {
    const errCode = String(err?.cause?.code || err?.code || '').toUpperCase();
    const errMsg = String(err?.message || '').toLowerCase();

    if (err?.name === 'AbortError' || errCode === 'ETIMEDOUT' || errCode === 'UND_ERR_CONNECT_TIMEOUT') {
      return sendJson(res, 503, {
        ok: false,
        code: 'TIMEOUT',
      });
    }

    if (
      errCode === 'ENOTFOUND' ||
      errCode === 'EAI_AGAIN' ||
      errCode === 'ERR_NAME_NOT_RESOLVED' ||
      errMsg.includes('enotfound')
    ) {
      return sendJson(res, 503, {
        ok: false,
        code: 'DNS_ERROR',
      });
    }

    if (errCode === 'ECONNREFUSED' || errCode === 'ECONNRESET') {
      return sendJson(res, 503, {
        ok: false,
        code: 'ORIGIN_DOWN',
      });
    }

    return sendJson(res, 503, {
      ok: false,
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timeout);
  }
}
