import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

export function sanitizeSupabaseUrl(url?: string): string {
  if (!url) return '';
  let cleaned = url.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_URL\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  cleaned = cleaned.replace(/\/+$/, '');
  cleaned = cleaned.replace(/\/rest\/v1\/?$/, '');
  cleaned = cleaned.replace(/\/auth\/v1\/?$/, '');
  cleaned = cleaned.replace(/\/+$/, '');
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    let pathname = parsed.pathname.replace(/\/+$/, '');
    pathname = pathname.replace(/\/rest\/v1$/, '').replace(/\/auth\/v1$/, '').replace(/\/+$/, '');
    return parsed.origin + (pathname === '/' ? '' : pathname);
  } catch {
    return '';
  }
}

export function sanitizeSupabaseKey(rawKey?: string): string {
  if (!rawKey) return '';
  let cleaned = rawKey.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_(?:SERVICE_ROLE|ANON)_KEY\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  return cleaned;
}

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
}

export function getServerSupabaseConfig(): {
  url: string;
  serviceRoleKey: string;
  anonKey: string;
  configured: boolean;
} {
  const url = sanitizeSupabaseUrl(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '');
  // SUPABASE_SERVICE_ROLE_KEY must ONLY be read from secure server-side environment variables.
  // Never read VITE_SUPABASE_SERVICE_ROLE_KEY and never fall back to SUPABASE_ANON_KEY for privileged DB ops.
  const serviceRoleKey = sanitizeSupabaseKey(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  const anonKey = sanitizeSupabaseKey(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '');

  const configured = Boolean(
    url &&
      serviceRoleKey &&
      url !== 'https://your-project-id.supabase.co' &&
      serviceRoleKey !== 'your-service-role-key'
  );

  return { url, serviceRoleKey, anonKey, configured };
}

export function isServerSupabaseConfigured(): boolean {
  return getServerSupabaseConfig().configured;
}

export function isServerAuthClientConfigured(): boolean {
  const cfg = getServerSupabaseConfig();
  const hasValidUrl = Boolean(cfg.url && cfg.url !== 'https://your-project-id.supabase.co');
  const hasValidAnon = Boolean(cfg.anonKey && cfg.anonKey !== 'your-anon-public-key');
  const hasValidService = Boolean(cfg.serviceRoleKey && cfg.serviceRoleKey !== 'your-service-role-key');
  return hasValidUrl && (hasValidAnon || hasValidService);
}

export function assertServerSupabaseConfigured(): void {
  const { configured } = getServerSupabaseConfig();
  if (!configured) {
    throw new Error(
      'Server Supabase configuration is missing. Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
}

export const supabaseUrl = getServerSupabaseConfig().url;
export const isSupabaseConfigured = isServerSupabaseConfigured();

let cachedClientKey = '';
let cachedAdminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  const cfg = getServerSupabaseConfig();
  if (!cfg.configured) {
    if (isProductionRuntime()) {
      throw new Error(
        'Server Supabase credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are missing in production.'
      );
    }
    return createClient('https://placeholder.supabase.co', 'placeholder-key', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  const key = `${cfg.url}::${cfg.serviceRoleKey}`;
  if (!cachedAdminClient || cachedClientKey !== key) {
    cachedClientKey = key;
    cachedAdminClient = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdminClient;
}

/**
 * Ephemeral server-side GoTrue auth client for /api/auth/* routes.
 * Uses anon key when provided, or service-role key exclusively inside server memory.
 */
export function getServerAuthClient(): SupabaseClient {
  const cfg = getServerSupabaseConfig();
  const validAnon = cfg.anonKey && cfg.anonKey !== 'your-anon-public-key' ? cfg.anonKey : '';
  const validService =
    cfg.serviceRoleKey && cfg.serviceRoleKey !== 'your-service-role-key' ? cfg.serviceRoleKey : '';
  const keyToUse = validAnon || validService;
  if (!cfg.url || cfg.url === 'https://your-project-id.supabase.co' || !keyToUse) {
    throw new Error('Authentication server credentials are not configured.');
  }
  return createClient(cfg.url, keyToUse, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

// Dynamic Proxy so imports always see live configuration and fail closed in production
export const supabaseAdmin: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseAdmin();
    const val = (client as any)[prop];
    return typeof val === 'function' ? val.bind(client) : val;
  },
});

/**
 * Validates a Supabase JWT Bearer token from the incoming request Authorization header.
 * Returns the authentic Supabase User object if valid, or null.
 * Demo tokens are strictly forbidden in production and whenever Supabase is configured.
 */
export async function authenticateRequest(rawAuthHeader?: string | string[] | null): Promise<User | null> {
  const headerValue = Array.isArray(rawAuthHeader) ? rawAuthHeader[0] : rawAuthHeader;
  if (!headerValue || typeof headerValue !== 'string') {
    return null;
  }

  const match = headerValue.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return null;
  }

  const token = match[1].trim();
  if (!token) return null;

  const production = isProductionRuntime();
  const configured = isServerSupabaseConfigured();

  // Strictly disallow demo tokens in production or whenever real Supabase is configured
  if (token.startsWith('demo-token-')) {
    if (production || configured) {
      return null;
    }

    const rawUserId = token.replace('demo-token-', '').trim();
    if (/^[a-zA-Z0-9_-]{1,64}$/.test(rawUserId)) {
      return {
        id: rawUserId,
        email: `${rawUserId}@dealguard.local`,
        user_metadata: { full_name: 'Creator' },
      } as unknown as User;
    }
    return null;
  }

  // Fail closed if server Supabase credentials are missing
  if (!configured) {
    return null;
  }

  try {
    const { data: { user }, error } = await getSupabaseAdmin().auth.getUser(token);
    if (error || !user) {
      return null;
    }
    return user;
  } catch (err) {
    console.error('Error authenticating request token:', (err as Error)?.message || err);
    return null;
  }
}
