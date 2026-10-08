import dns from 'dns';
import { promisify } from 'util';
import net from 'net';

const dnsLookup = promisify(dns.lookup);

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

  // 240.0.0.0/4 (Reserved: 240.0.0.0 - 255.255.255.254)
  if (a >= 240) return true;

  return false;
}

/**
 * Checks whether an IPv6 address belongs to a private, loopback, link-local, or unique-local range.
 */
export function isPrivateIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();

  // Loopback (::1) or Unspecified (::)
  if (normalized === '::1' || normalized === '::') return true;

  // IPv4-mapped IPv6 (::ffff:192.0.2.1)
  if (normalized.startsWith('::ffff:')) {
    const ipv4Part = normalized.replace('::ffff:', '');
    if (net.isIPv4(ipv4Part)) {
      return isPrivateIPv4(ipv4Part);
    }
    return true;
  }

  // Unique local addresses (fc00::/7 -> fc00:: to fdff::)
  if (/^f[cd][0-9a-f]{2}:/i.test(normalized)) return true;

  // Link-local addresses (fe80::/10 -> fe80:: to febf::)
  if (/^fe[89ab][0-9a-f]:/i.test(normalized)) return true;

  // Discard prefix (100::/64)
  if (normalized.startsWith('100:')) return true;

  // Documentation prefix (2001:db8::/32)
  if (normalized.startsWith('2001:db8:')) return true;

  // Multicast (ff00::/8)
  if (normalized.startsWith('ff')) return true;

  return false;
}

/**
 * Validates whether an IP address is private/internal.
 */
export function isPrivateIP(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    return isPrivateIPv4(ip);
  }
  if (version === 6) {
    return isPrivateIPv6(ip);
  }
  return true; // Not a valid IP -> unsafe
}

/**
 * Validates a user-supplied URL to prevent Server-Side Request Forgery (SSRF).
 * Returns the parsed URL if safe, or throws a descriptive error.
 */
export async function validateSafeUrl(rawUrl: string): Promise<URL> {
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

  const hostname = parsed.hostname.toLowerCase().trim();

  // 3. Disallow empty hostname
  if (!hostname) {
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
  if (BLOCKED_HOSTNAMES.includes(hostname)) {
    throw new Error('Access to local or cloud metadata hostnames is forbidden.');
  }

  // Reject internal TLDs
  if (
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.lan') ||
    hostname.endsWith('.home') ||
    hostname.endsWith('.arpa')
  ) {
    throw new Error('Access to internal domain spaces is forbidden.');
  }

  // 5. If hostname is directly an IP literal, validate directly
  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      throw new Error('Access to private, loopback, or cloud-metadata IP addresses is forbidden.');
    }
    return parsed;
  }

  // 6. Resolve DNS hostnames to verify they don't point to private IP subnets
  try {
    const addresses = await dnsLookup(hostname, { all: true });
    if (!addresses || addresses.length === 0) {
      throw new Error(`Unable to resolve hostname "${hostname}".`);
    }

    for (const record of addresses) {
      if (isPrivateIP(record.address)) {
        throw new Error(
          `Domain "${hostname}" resolves to a restricted internal address (${record.address}). Access is forbidden.`
        );
      }
    }
  } catch (dnsErr: any) {
    if (dnsErr.message?.includes('resolves to a restricted') || dnsErr.message?.includes('forbidden')) {
      throw dnsErr;
    }
    throw new Error(`DNS resolution failed for hostname "${hostname}": ${dnsErr.message || 'Host not found'}`);
  }

  return parsed;
}

/**
 * Safely fetches a remote URL with strict SSRF protections:
 * - Pre-validates destination URL
 * - Follows maximum 3 redirects, re-validating every redirect target
 * - Imposes a strict timeout
 * - Imposes a maximum download size limit
 */
export async function safeFetchUrl(
  url: string,
  options: {
    maxRedirects?: number;
    maxSizeBytes?: number;
    timeoutMs?: number;
    headers?: Record<string, string>;
  } = {}
): Promise<{ text: string; status: number; contentType: string; finalUrl: string }> {
  const maxRedirects = options.maxRedirects ?? 3;
  const maxSizeBytes = options.maxSizeBytes ?? 1024 * 1024 * 2; // 2MB max
  const timeoutMs = options.timeoutMs ?? 8000;

  let currentUrl = url;
  let redirectsCount = 0;

  while (redirectsCount <= maxRedirects) {
    // 1. Validate the URL before each request hop
    const validatedUrl = await validateSafeUrl(currentUrl);

    // 2. Fetch with AbortController timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(validatedUrl.toString(), {
        method: 'GET',
        headers: {
          'User-Agent': 'DealGuard-Content-Bot/1.0 (+https://dealguard.local)',
          Accept: 'text/html,application/xhtml+xml,text/plain,application/json;q=0.9',
          ...options.headers,
        },
        redirect: 'manual', // Handle redirects manually to validate each target!
        signal: controller.signal,
      });

      clearTimeout(timer);

      // Handle redirect
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          throw new Error('Redirect response missing Location header.');
        }

        redirectsCount++;
        if (redirectsCount > maxRedirects) {
          throw new Error('Exceeded maximum allowed redirects (3).');
        }

        // Resolve relative redirect against current URL
        currentUrl = new URL(location, validatedUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(`Remote server responded with HTTP status ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type') || '';

      // Check Content-Length header if present
      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader) {
        const len = parseInt(contentLengthHeader, 10);
        if (len > maxSizeBytes) {
          throw new Error(`Content length exceeds maximum permitted size of ${maxSizeBytes} bytes.`);
        }
      }

      // Read response body with chunk size limit
      const reader = response.body?.getReader();
      if (!reader) {
        const fullText = await response.text();
        if (fullText.length > maxSizeBytes) {
          return {
            text: fullText.slice(0, maxSizeBytes),
            status: response.status,
            contentType,
            finalUrl: validatedUrl.toString(),
          };
        }
        return {
          text: fullText,
          status: response.status,
          contentType,
          finalUrl: validatedUrl.toString(),
        };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.length;
          if (totalBytes > maxSizeBytes) {
            reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }

      const merged = Buffer.concat(chunks);
      const text = merged.toString('utf8');

      return {
        text,
        status: response.status,
        contentType,
        finalUrl: validatedUrl.toString(),
      };
    } catch (err: any) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        throw new Error(`Request timed out after ${timeoutMs}ms.`);
      }
      throw err;
    }
  }

  throw new Error('Redirect loop or limit exceeded.');
}
