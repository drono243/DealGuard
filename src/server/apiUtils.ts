/**
 * Safe JSON response helper compatible across:
 * - Express (res.status(code).json(data))
 * - Vercel Serverless Functions (@vercel/node)
 * - Raw Node.js HTTP ServerResponse (res.statusCode, res.setHeader, res.end)
 */
export function sendJson(res: any, statusCode: number, data: any) {
  try {
    res.setHeader?.('Content-Type', 'application/json');
  } catch {
    // header might already be sent or unsupported
  }

  // 1. Try Express chained res.status(code).json(data) or res.status(code).send(data)
  if (typeof res.status === 'function') {
    try {
      const chained = res.status(statusCode);
      if (chained && typeof chained.json === 'function') {
        return chained.json(data);
      }
      if (chained && typeof chained.end === 'function') {
        return chained.end(JSON.stringify(data));
      }
    } catch {
      // Fall through to direct property checks
    }
  }

  // 2. If res.json is directly on res
  if (typeof res.json === 'function') {
    if (typeof res.status === 'function') {
      try { res.status(statusCode); } catch {}
    } else {
      res.statusCode = statusCode;
    }
    return res.json(data);
  }

  // 3. Raw Node.js ServerResponse
  res.statusCode = statusCode;
  if (typeof res.end === 'function') {
    return res.end(JSON.stringify(data));
  }
  return data;
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeParsedObject<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeParsedObject(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!DANGEROUS_KEYS.has(k)) {
        clean[k] = sanitizeParsedObject(v);
      }
    }
    return clean as T;
  }
  return value;
}

/**
 * Safely parse JSON request body regardless of runtime environment,
 * stripping prototype-pollution keys (__proto__, constructor, prototype).
 */
export async function parseJsonBody(req: any, maxBytes: number = 30 * 1024 * 1024): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return sanitizeParsedObject(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return sanitizeParsedObject(JSON.parse(req.body));
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let data = '';
    let totalBytes = 0;
    let aborted = false;
    req.on?.('data', (chunk: any) => {
      if (aborted) return;
      totalBytes += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
      if (totalBytes > maxBytes) {
        aborted = true;
        resolve({});
        return;
      }
      data += chunk;
    });
    req.on?.('end', () => {
      if (aborted) return;
      try {
        resolve(data ? sanitizeParsedObject(JSON.parse(data)) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', () => resolve({}));
  });
}
