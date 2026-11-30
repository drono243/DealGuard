export class PayloadTooLargeError extends Error {
  status = 413;
  code = 'PAYLOAD_TOO_LARGE';
  constructor(maxBytes: number) {
    super(`Request payload exceeds the maximum permitted size of ${Math.round(maxBytes / (1024 * 1024)) || 1}MB.`);
    this.name = 'PayloadTooLargeError';
  }
}

export class InvalidJsonError extends Error {
  status = 400;
  code = 'INVALID_JSON';
  constructor(message = 'Invalid JSON request body.') {
    super(message);
    this.name = 'InvalidJsonError';
  }
}

/**
 * Safe JSON response helper compatible across:
 * - Express (res.status(code).json(data))
 * - Vercel Serverless Functions (@vercel/node)
 * - Raw Node.js HTTP ServerResponse (res.statusCode, res.setHeader, res.end)
 */
export function sendJson(res: any, statusCode: number, data: any) {
  try {
    res.setHeader?.('Content-Type', 'application/json');
    const existingCacheControl = res.getHeader?.('Cache-Control');
    if (!existingCacheControl) {
      res.setHeader?.('Cache-Control', 'private, no-store');
    }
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
 * rejecting oversized payloads early and stripping prototype-pollution keys.
 */
export async function parseJsonBody(req: any, maxBytes: number = 1024 * 1024): Promise<any> {
  const rawContentLength = req?.headers?.['content-length'] ?? req?.headers?.['Content-Length'];
  if (rawContentLength !== undefined) {
    const parsedLength = Number(Array.isArray(rawContentLength) ? rawContentLength[0] : rawContentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (req?.body !== undefined && req?.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      const str = req.body.toString('utf8').trim();
      if (!str) return {};
      try {
        return sanitizeParsedObject(JSON.parse(str));
      } catch {
        throw new InvalidJsonError();
      }
    }
    if (typeof req.body === 'object') {
      const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (approxBytes > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      return sanitizeParsedObject(req.body);
    }
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      const trimmed = req.body.trim();
      if (!trimmed) return {};
      try {
        return sanitizeParsedObject(JSON.parse(trimmed));
      } catch {
        throw new InvalidJsonError();
      }
    }
  }

  if (typeof req?.on !== 'function') {
    return {};
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: any) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        try {
          req.pause?.();
          req.destroy?.();
        } catch {}
        finishErr(new PayloadTooLargeError(maxBytes));
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const rawText = Buffer.concat(chunks).toString('utf8').trim();
      if (!rawText) {
        resolve({});
        return;
      }
      try {
        resolve(sanitizeParsedObject(JSON.parse(rawText)));
      } catch {
        reject(new InvalidJsonError());
      }
    });

    req.on('error', () => {
      finishErr(new InvalidJsonError('Failed to read request body.'));
    });
  });
}
