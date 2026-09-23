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

/**
 * Safely parse JSON request body regardless of runtime environment.
 */
export async function parseJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let data = '';
    req.on?.('data', (chunk: any) => {
      data += chunk;
    });
    req.on?.('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', () => resolve({}));
  });
}
