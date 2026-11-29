import {
  enforceRateLimit,
  getClientIp
} from "./chunk-6CKQU4BV.js";
import {
  sanitizeSupabaseUrl
} from "./chunk-XU7JEELR.js";
import {
  sendJson
} from "./chunk-5FCD5FZY.js";

// api/health.ts
function getQueryCheckParam(req) {
  if (req.query && typeof req.query.check === "string") {
    return req.query.check;
  }
  try {
    const rawUrl = typeof req.url === "string" ? req.url : "";
    const parsed = new URL(rawUrl, "http://localhost");
    return parsed.searchParams.get("check") || void 0;
  } catch {
    return void 0;
  }
}
function sanitizePublicAnonKey(rawKey) {
  if (!rawKey) return "";
  let cleaned = rawKey.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_ANON_KEY\s*=\s*/i, "").trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, "").trim();
  return cleaned;
}
async function handler(req, res) {
  if (req.method && req.method !== "GET") {
    res.setHeader?.("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    res.setHeader?.("Cache-Control", "no-store, no-cache, must-revalidate");
  } catch {
  }
  const checkMode = getQueryCheckParam(req);
  if (checkMode !== "auth") {
    return sendJson(res, 200, {
      status: "ok",
      service: "DealGuard Subscription API",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  const clientIp = getClientIp(req);
  if (enforceRateLimit(req, res, clientIp, { limit: 60, windowMs: 6e4, prefix: "auth-health" })) {
    return;
  }
  const supabaseUrl = sanitizeSupabaseUrl(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ""
  );
  if (!supabaseUrl || supabaseUrl === "https://your-project-id.supabase.co") {
    return sendJson(res, 200, {
      ok: false,
      code: "NOT_CONFIGURED",
      host: null
    });
  }
  let host = "";
  try {
    host = new URL(supabaseUrl).hostname;
  } catch {
    return sendJson(res, 200, {
      ok: false,
      code: "NOT_CONFIGURED",
      host: null
    });
  }
  const anonKey = sanitizePublicAnonKey(
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ""
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const headers = {};
    if (anonKey) {
      headers["apikey"] = anonKey;
    }
    const response = await fetch(`${supabaseUrl}/auth/v1/health`, {
      method: "GET",
      headers,
      signal: controller.signal
    });
    if (response.ok || !anonKey && response.status === 401) {
      return sendJson(res, 200, {
        ok: true,
        code: "HEALTHY",
        httpStatus: response.status,
        host
      });
    }
    if ([521, 502, 503, 504].includes(response.status)) {
      return sendJson(res, 200, {
        ok: false,
        code: "ORIGIN_DOWN",
        httpStatus: response.status,
        host
      });
    }
    return sendJson(res, 200, {
      ok: false,
      code: "AUTH_ERROR",
      httpStatus: response.status,
      host
    });
  } catch (err) {
    const errCode = String(err?.cause?.code || err?.code || "").toUpperCase();
    const errMsg = String(err?.message || "").toLowerCase();
    if (err?.name === "AbortError" || errCode === "ETIMEDOUT" || errCode === "UND_ERR_CONNECT_TIMEOUT") {
      return sendJson(res, 200, {
        ok: false,
        code: "TIMEOUT",
        host
      });
    }
    if (errCode === "ENOTFOUND" || errCode === "EAI_AGAIN" || errCode === "ERR_NAME_NOT_RESOLVED" || errMsg.includes("enotfound")) {
      return sendJson(res, 200, {
        ok: false,
        code: "DNS_ERROR",
        host
      });
    }
    if (errCode === "ECONNREFUSED" || errCode === "ECONNRESET") {
      return sendJson(res, 200, {
        ok: false,
        code: "ORIGIN_DOWN",
        host
      });
    }
    return sendJson(res, 200, {
      ok: false,
      code: "NETWORK_ERROR",
      host
    });
  } finally {
    clearTimeout(timeout);
  }
}
export {
  handler as default
};
