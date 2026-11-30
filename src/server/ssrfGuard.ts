import dns from 'dns';
import http from 'http';
import https from 'https';
import tls from 'tls';
import { promisify } from 'util';
import net from 'net';

const defaultDnsLookup = promisify(dns.lookup);

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export type DnsLookupFn = (
  hostname: string,
  options: { all: true }
) => Promise<Array<{ address: string; family: number }>>;

export interface ValidatedSafeTarget {
  url: URL;
  hostname: string;
  resolvedIp: string;
  family: 4 | 6;
  allAddresses: ResolvedAddress[];
}

export interface SafeHttpRequestArgs {
  url: URL;
  hostname: string;
  resolvedIp: string;
  family: 4 | 6;
  headers: Record<string, string>;
  timeoutMs: number;
  maxSizeBytes: number;
  servername?: string;
}

export interface SafeHttpResponse {
  status: number;
  statusText: string;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

export type SafeRequestFn = (args: SafeHttpRequestArgs) => Promise<SafeHttpResponse>;

function stripBrackets(hostname: string): string {
  const trimmed = hostname.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Checks whether an IPv4 address belongs to a private, loopback, link-local, or reserved subnet.
 */
export function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => parseInt(p, 10));
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Treat invalid IPv4 representation as dangerous
  }

  const [a, b, c] = parts;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;

  // 10.0.0.0/8 (Private network)
  if (a === 10) return true;

  // 100.64.0.0/10 (Shared address / CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;

  // 127.0.0.0/8 (Loopback addresses)
  if (a === 127) return true;

  // 169.254.0.0/16 (Link-local & Cloud Metadata endpoint 169.254.169.254)
  if (a === 169 && b === 254) return true;

  // 172.16.0.0/12 (Private network: 172.16.0.0 - 172.31.255.255)
  if (a === 172 && b >= 16 && b <= 31) return true;

  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 0) return true;

  // 192.0.2.0/24 (Documentation / TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;

  // 192.88.99.0/24 (6to4 Relay Anycast)
  if (a === 192 && b === 88 && c === 99) return true;

  // 192.168.0.0/16 (Private network)
  if (a === 192 && b === 168) return true;

  // 198.18.0.0/15 (Network benchmark tests)
  if (a === 198 && (b === 18 || b === 19)) return true;

  // 198.51.100.0/24 (Documentation / TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;

  // 203.0.113.0/24 (Documentation / TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;

  // 224.0.0.0/4 (Multicast: 224.0.0.0 - 239.255.255.255)
  if (a >= 224 && a <= 239) return true;

  // 240.0.0.0/4 (Reserved: 240.0.0.0 - 255.255.255.255)
  if (a >= 240) return true;

  return false;
}

/**
 * Parses an IPv6 string into 8 16-bit integer groups, expanding :: and mixed IPv4 tails.
 * Returns null if invalid.
 */
function parseIPv6Words(rawIp: string): number[] | null {
  let ip = stripBrackets(rawIp).toLowerCase().trim();
  if (!ip || ip.includes('%')) {
    return null; // Reject zone IDs or empty values
  }

  // Handle mixed IPv4 tail (e.g. ::ffff:127.0.0.1 or 64:ff9b::10.0.0.1)
  const lastColon = ip.lastIndexOf(':');
  if (ip.includes('.')) {
    if (lastColon === -1) return null;
    const ipv4Part = ip.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map((n) => parseInt(n, 10));
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    ip = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseGroups = (segment: string): number[] | null => {
    if (!segment) return [];
    const parts = segment.split(':');
    const out: number[] = [];
    for (const part of parts) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      out.push(parseInt(part, 16));
    }
    return out;
  };

  if (doubleColonParts.length === 2) {
    const left = parseGroups(doubleColonParts[0]);
    const right = parseGroups(doubleColonParts[1]);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    return [...left, ...Array(missing).fill(0), ...right];
  }

  const groups = parseGroups(ip);
  if (!groups || groups.length !== 8) return null;
  return groups;
}

function wordsToIPv4(hiWord: number, loWord: number): string {
  return `${(hiWord >> 8) & 0xff}.${hiWord & 0xff}.${(loWord >> 8) & 0xff}.${loWord & 0xff}`;
}

/**
 * Checks whether an IPv6 address belongs to a private, loopback, link-local, mapped-private, or reserved range.
 */
export function isPrivateIPv6(ip: string): boolean {
  const w = parseIPv6Words(ip);
  if (!w) {
    return true; // Invalid or zoned IPv6 treated as unsafe
  }

  const isAllZeroPrefix = (count: number) => w.slice(0, count).every((x) => x === 0);

  // Unspecified (::)
  if (isAllZeroPrefix(8)) return true;

  // Loopback (::1)
  if (isAllZeroPrefix(7) && w[7] === 1) return true;

  // IPv4-mapped IPv6 (::ffff:0:0/96)
  if (isAllZeroPrefix(5) && w[5] === 0xffff) {
    return isPrivateIPv4(wordsToIPv4(w[6], w[7]));
  }

  // IPv4-compatible IPv6 (::/96)
  if (isAllZeroPrefix(6)) {
    return true;
  }

  // IPv4-translated (::ffff:0:0:0/96)
  if (isAllZeroPrefix(4) && w[4] === 0xffff && w[5] === 0) {
    return isPrivateIPv4(wordsToIPv4(w[6], w[7]));
  }

  // NAT64 well-known & local-use prefixes (64:ff9b::/96, 64:ff9b:1::/48)
  if (w[0] === 0x0064 && w[1] === 0xff9b && (w[2] === 0 || w[2] === 1)) {
    return true;
  }

  // Discard prefix (100::/64)
  if (w[0] === 0x0100 && w[1] === 0 && w[2] === 0 && w[3] === 0) return true;

  // 6to4 (2002::/16) — inspect embedded IPv4 and also block private relays
  if (w[0] === 0x2002) {
    if (isPrivateIPv4(wordsToIPv4(w[1], w[2]))) return true;
  }

  // Teredo (2001:0000::/32), Benchmarking (2001:2::/48), Documentation (2001:db8::/32)
  if (w[0] === 0x2001 && (w[1] === 0x0000 || (w[1] === 0x0002 && w[2] === 0) || w[1] === 0x0db8)) {
    return true;
  }

  // Unique local addresses (fc00::/7 -> fc00:: to fdff::)
  if ((w[0] & 0xfe00) === 0xfc00) return true;

  // Link-local addresses (fe80::/10 -> fe80:: to febf::)
  if ((w[0] & 0xffc0) === 0xfe80) return true;

  // Deprecated site-local (fec0::/10)
  if ((w[0] & 0xffc0) === 0xfec0) return true;

  // Multicast (ff00::/8)
  if ((w[0] & 0xff00) === 0xff00) return true;

  return false;
}

/**
 * Validates whether an IP address (IPv4 or IPv6, with or without brackets) is private/internal.
 */
export function isPrivateIP(ip: string): boolean {
  const clean = stripBrackets(ip);
  const version = net.isIP(clean);
  if (version === 4) {
    return isPrivateIPv4(clean);
  }
  if (version === 6) {
    return isPrivateIPv6(clean);
  }
  return true; // Not a valid IP -> unsafe
}

/**
 * Validates a user-supplied URL to prevent SSRF and returns the single resolved & pinned IP
 * to be used for the outbound socket connection (eliminating DNS rebinding TOCTOU).
 */
export async function validateAndResolveSafeUrl(
  rawUrl: string,
  deps: { lookupFn?: DnsLookupFn } = {}
): Promise<ValidatedSafeTarget> {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('Invalid URL parameter provided.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }

  // 1. Protocol check: Strictly allow http and https
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Only HTTP and HTTPS are permitted.`);
  }

  // 2. Reject embedded user credentials (e.g. http://admin:pass@host)
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials/userinfo are not permitted.');
  }

  const cleanHost = stripBrackets(parsed.hostname.toLowerCase().trim());

  // 3. Disallow empty hostname
  if (!cleanHost) {
    throw new Error('URL hostname is required.');
  }

  // 4. Blacklist obvious local/internal hostnames
  const BLOCKED_HOSTNAMES = [
    'localhost',
    'localhost.localdomain',
    'metadata.google.internal',
    'metadata',
    'instance-data',
  ];
  if (BLOCKED_HOSTNAMES.includes(cleanHost)) {
    throw new Error('Access to local or cloud metadata hostnames is forbidden.');
  }

  // Reject internal TLDs
  if (
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.internal') ||
    cleanHost.endsWith('.localhost') ||
    cleanHost.endsWith('.lan') ||
    cleanHost.endsWith('.home') ||
    cleanHost.endsWith('.arpa')
  ) {
    throw new Error('Access to internal domain spaces is forbidden.');
  }

  // 5. If hostname is directly an IP literal, validate directly and pin itself
  const literalFamily = net.isIP(cleanHost);
  if (literalFamily === 4 || literalFamily === 6) {
    if (isPrivateIP(cleanHost)) {
      throw new Error('Access to private, loopback, or cloud-metadata IP addresses is forbidden.');
    }
    return {
      url: parsed,
      hostname: cleanHost,
      resolvedIp: cleanHost,
      family: literalFamily as 4 | 6,
      allAddresses: [{ address: cleanHost, family: literalFamily as 4 | 6 }],
    };
  }

  // 6. Resolve DNS hostnames once, validate all returned records, and pin a validated IP
  const lookupFn: DnsLookupFn =
    deps.lookupFn ||
    ((host, opts) => defaultDnsLookup(host, opts) as Promise<Array<{ address: string; family: number }>>);

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookupFn(cleanHost, { all: true });
  } catch (dnsErr: any) {
    throw new Error(`DNS resolution failed for hostname "${cleanHost}": ${dnsErr?.message || 'Host not found'}`);
  }

  if (!addresses || addresses.length === 0) {
    throw new Error(`Unable to resolve hostname "${cleanHost}".`);
  }

  const normalizedAddresses: ResolvedAddress[] = [];
  for (const record of addresses) {
    const addr = stripBrackets(String(record.address || '').trim());
    if (isPrivateIP(addr)) {
      throw new Error(
        `Domain "${cleanHost}" resolves to a restricted internal address (${addr}). Access is forbidden.`
      );
    }
    const fam = net.isIP(addr);
    if (fam !== 4 && fam !== 6) {
      throw new Error(`Domain "${cleanHost}" resolved to an invalid IP address.`);
    }
    normalizedAddresses.push({ address: addr, family: fam });
  }

  const primary = normalizedAddresses[0];
  return {
    url: parsed,
    hostname: cleanHost,
    resolvedIp: primary.address,
    family: primary.family,
    allAddresses: normalizedAddresses,
  };
}

/**
 * Validates a user-supplied URL to prevent Server-Side Request Forgery (SSRF).
 * Returns the parsed URL if safe, or throws a descriptive error.
 */
export async function validateSafeUrl(
  rawUrl: string,
  deps: { lookupFn?: DnsLookupFn } = {}
): Promise<URL> {
  const target = await validateAndResolveSafeUrl(rawUrl, deps);
  return target.url;
}

/**
 * Executes an HTTP or HTTPS GET request pinned directly to `args.resolvedIp` via a custom
 * `lookup` hook, preserving `Host` header, TLS SNI (`servername`), and certificate hostname validation.
 */
export function executePinnedHttpRequest(args: SafeHttpRequestArgs): Promise<SafeHttpResponse> {
  const { url, hostname, resolvedIp, family, headers, timeoutMs, maxSizeBytes, servername } = args;
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;
  const port = url.port ? Number(url.port) : isHttps ? 443 : 80;
  const requestPath = `${url.pathname || '/'}${url.search || ''}`;

  return new Promise((resolve, reject) => {
    let settled = false;
    let req: http.ClientRequest | null = null;
    let resRef: http.IncomingMessage | null = null;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        resRef?.destroy();
      } catch {}
      try {
        req?.destroy();
      } catch {}
      reject(err);
    };

    const timer = setTimeout(() => {
      fail(new Error(`Request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    const pinnedLookup: http.AgentOptions['lookup'] = (_host: string, options: any, cb: any) => {
      if (typeof options === 'function') {
        options(null, resolvedIp, family);
        return;
      }
      if (options && options.all) {
        cb(null, [{ address: resolvedIp, family }]);
        return;
      }
      cb(null, resolvedIp, family);
    };

    const reqOptions: https.RequestOptions = {
      protocol: url.protocol,
      hostname,
      port,
      path: requestPath,
      method: 'GET',
      headers: {
        ...headers,
        Host: url.host,
      },
      lookup: pinnedLookup,
      ...(isHttps
        ? {
            rejectUnauthorized: true,
            ...(servername ? { servername } : {}),
            checkServerIdentity: (_host: string, cert: tls.PeerCertificate) =>
              tls.checkServerIdentity(hostname, cert),
          }
        : {}),
    };

    req = transport.request(reqOptions, (res) => {
      resRef = res;
      const status = res.statusCode || 0;
      const statusText = res.statusMessage || '';

      // Drain redirect responses without buffering body
      if (status >= 300 && status < 400) {
        res.resume();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status,
            statusText,
            headers: res.headers,
            body: Buffer.alloc(0),
          });
        }
        return;
      }

      const contentLengthHeader = res.headers['content-length'];
      if (contentLengthHeader) {
        const len = parseInt(
          Array.isArray(contentLengthHeader) ? contentLengthHeader[0] : contentLengthHeader,
          10
        );
        if (Number.isFinite(len) && len > maxSizeBytes) {
          fail(new Error(`Content length exceeds maximum permitted size of ${maxSizeBytes} bytes.`));
          return;
        }
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;

      res.on('data', (chunk: Buffer | string) => {
        if (settled) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > maxSizeBytes) {
          const remaining = maxSizeBytes - (totalBytes - buf.length);
          if (remaining > 0) {
            chunks.push(buf.subarray(0, remaining));
          }
          res.destroy();
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve({
              status,
              statusText,
              headers: res.headers,
              body: Buffer.concat(chunks),
            });
          }
          return;
        }
        chunks.push(buf);
      });

      res.on('end', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          status,
          statusText,
          headers: res.headers,
          body: Buffer.concat(chunks),
        });
      });

      res.on('error', (err) => fail(err));
    });

    req.on('error', (err) => fail(err));
    req.end();
  });
}

/**
 * Safely fetches a remote URL with strict SSRF protections:
 * - Pre-validates destination URL & resolves DNS once
 * - Pins the outbound TCP connection to the exact validated IP (preventing DNS rebinding)
 * - Preserves original Host header and TLS SNI / certificate verification
 * - Follows maximum 3 redirects, re-validating and pinning every redirect target
 * - Imposes a strict timeout and maximum download size limit
 */
export async function safeFetchUrl(
  url: string,
  options: {
    maxRedirects?: number;
    maxSizeBytes?: number;
    timeoutMs?: number;
    headers?: Record<string, string>;
    lookupFn?: DnsLookupFn;
    requestFn?: SafeRequestFn;
  } = {}
): Promise<{ text: string; status: number; contentType: string; finalUrl: string }> {
  const maxRedirects = options.maxRedirects ?? 3;
  const maxSizeBytes = options.maxSizeBytes ?? 1024 * 1024 * 2; // 2MB max
  const timeoutMs = options.timeoutMs ?? 8000;
  const requestFn = options.requestFn || executePinnedHttpRequest;

  let currentUrl = url;
  let redirectsCount = 0;

  while (redirectsCount <= maxRedirects) {
    // 1. Validate URL and resolve DNS once per hop
    const target = await validateAndResolveSafeUrl(currentUrl, { lookupFn: options.lookupFn });

    const isHttps = target.url.protocol === 'https:';
    const isIpLiteral = net.isIP(target.hostname) !== 0;

    // 2. Execute pinned request with Host & TLS servername preserved
    const response = await requestFn({
      url: target.url,
      hostname: target.hostname,
      resolvedIp: target.resolvedIp,
      family: target.family,
      servername: isHttps && !isIpLiteral ? target.hostname : undefined,
      headers: {
        'User-Agent': 'DealGuard-Content-Bot/1.0 (+https://dealguard.local)',
        Accept: 'text/html,application/xhtml+xml,text/plain,application/json;q=0.9',
        ...options.headers,
        Host: target.url.host,
      },
      timeoutMs,
      maxSizeBytes,
    });

    // 3. Handle redirects manually — every hop goes back through validateAndResolveSafeUrl
    if (response.status >= 300 && response.status < 400) {
      const rawLocation = response.headers['location'] ?? response.headers['Location'];
      const location = Array.isArray(rawLocation) ? rawLocation[0] : rawLocation;
      if (!location) {
        throw new Error('Redirect response missing Location header.');
      }

      redirectsCount++;
      if (redirectsCount > maxRedirects) {
        throw new Error(`Exceeded maximum allowed redirects (${maxRedirects}).`);
      }

      currentUrl = new URL(location, target.url).toString();
      continue;
    }

    if (response.status < 200 || response.status >= 300) {
      throw new Error(`Remote server responded with HTTP status ${response.status}: ${response.statusText}`);
    }

    const rawContentType = response.headers['content-type'] ?? response.headers['Content-Type'];
    const contentType = Array.isArray(rawContentType) ? rawContentType[0] : rawContentType || '';

    return {
      text: response.body.toString('utf8'),
      status: response.status,
      contentType,
      finalUrl: target.url.toString(),
    };
  }

  throw new Error('Redirect loop or limit exceeded.');
}
