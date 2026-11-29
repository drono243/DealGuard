import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

export function sanitizeSupabaseUrl(url?: string): string {
  if (!url) return '';
  let cleaned = url.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_URL\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  cleaned = cleaned.replace(/\/+$/, '');
  cleaned = cleaned.replace(/\/rest\/v1\/?$/, '');
  cleaned = cleaned.replace(/\/auth\/v1\/?$/, '');
  return cleaned.replace(/\/+$/, '');
}

// Resolve environment variables across Node.js / Vite / Vercel
const rawSupabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  '';

export const supabaseUrl = sanitizeSupabaseUrl(rawSupabaseUrl);

// SUPABASE_SERVICE_ROLE_KEY must ONLY be read from secure server-side environment variables.
// Never read VITE_SUPABASE_SERVICE_ROLE_KEY as Vite exposes VITE_* keys in client bundles.
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseServiceRoleKey &&
  supabaseUrl !== 'https://your-project-id.supabase.co'
);

// Admin client capable of executing privileged queries on subscriptions and webhooks
export const supabaseAdmin: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : createClient('https://placeholder.supabase.co', 'placeholder-key', {
      auth: {
        persistSession: false,
      },
    });

/**
 * Validates a Supabase JWT Bearer token from the incoming request Authorization header.
 * Returns the authentic Supabase User object if valid, or null.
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

  // Real Supabase validation: When Supabase is configured, enforce real cryptographic JWT verification
  if (isSupabaseConfigured) {
    // Strictly disallow demo-token bypass when real Supabase is configured
    if (token.startsWith('demo-token-')) {
      return null;
    }

    try {
      const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !user) {
        return null;
      }
      return user;
    } catch (err) {
      console.error('Error authenticating request token:', err);
      return null;
    }
  }

  // Demo fallback mode ONLY when Supabase credentials are not configured
  if (!isSupabaseConfigured && token.startsWith('demo-token-')) {
    const rawUserId = token.replace('demo-token-', '').trim();
    // Validate demo userId format to prevent injection
    if (/^[a-zA-Z0-9_-]{1,64}$/.test(rawUserId)) {
      return {
        id: rawUserId,
        email: `${rawUserId}@dealguard.local`,
        user_metadata: { full_name: 'Creator' },
      } as unknown as User;
    }
  }

  return null;
}
