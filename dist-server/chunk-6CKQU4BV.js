import {
  sendJson
} from "./chunk-5FCD5FZY.js";

// src/server/rateLimiter.ts
var rateLimitStore = /* @__PURE__ */ new Map();
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    record.timestamps = record.timestamps.filter((ts) => now - ts < 3e5);
    if (record.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
}, 3e5).unref?.();
function getClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (forwarded) {
    const ips = (Array.isArray(forwarded) ? forwarded[0] : forwarded).split(",");
    return ips[0].trim();
  }
  return req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || "127.0.0.1";
}
function checkRateLimit(key, options) {
  const { limit, windowMs } = options;
  const now = Date.now();
  const windowStart = now - windowMs;
  let record = rateLimitStore.get(key);
  if (!record) {
    record = { timestamps: [] };
    rateLimitStore.set(key, record);
  }
  record.timestamps = record.timestamps.filter((ts) => ts > windowStart);
  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0];
    const retryAfterMs = Math.max(1e3, oldestTimestamp + windowMs - now);
    const retryAfterSec = Math.ceil(retryAfterMs / 1e3);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec
    };
  }
  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: limit - record.timestamps.length,
    retryAfterSec: 0
  };
}
function enforceRateLimit(req, res, identifier, options) {
  const compositeKey = `${options.prefix || "rl"}:${identifier}`;
  const result = checkRateLimit(compositeKey, options);
  if (!result.allowed) {
    try {
      res.setHeader?.("Retry-After", result.retryAfterSec);
      res.setHeader?.("X-RateLimit-Limit", options.limit);
      res.setHeader?.("X-RateLimit-Remaining", 0);
    } catch {
    }
    sendJson(res, 429, {
      error: "Too many requests. Please slow down and try again shortly.",
      retryAfterSeconds: result.retryAfterSec,
      code: "RATE_LIMIT_EXCEEDED"
    });
    return true;
  }
  try {
    res.setHeader?.("X-RateLimit-Limit", options.limit);
    res.setHeader?.("X-RateLimit-Remaining", result.remaining);
  } catch {
  }
  return false;
}

export {
  getClientIp,
  checkRateLimit,
  enforceRateLimit
};
