import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Normalizes and sanitizes the Supabase project URL.
 * 
 * Supabase requires the base project origin (e.g. `https://<ref>.supabase.co`).
 * When users inadvertently copy the REST endpoint (e.g. `https://<ref>.supabase.co/rest/v1/`),
 * Supabase's Auth client constructs paths relative to it (such as `/rest/v1/auth/v1/authorize?provider=google`),
 * which hits the PostgREST server instead of the Supabase GoTrue Auth service, returning:
 * `{"message":"No API key found in request","hint":"No apikey request header or url param was found."}`.
 * 
 * This helper strips `/rest/v1`, `/auth/v1`, and any trailing slashes so both Auth and
 * Database operations use the proper base endpoints.
 */
export const sanitizeSupabaseUrl = (url: string): string => {
  if (!url) return '';
  let cleaned = url.trim();
  // Strip accidental "VITE_SUPABASE_URL=" or "SUPABASE_URL=" prefix if pasted from .env
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_URL\s*=\s*/i, '').trim();
  // Strip surrounding quotes if present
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
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
  } catch {
    return '';
  }
};

const sanitizeAnonKey = (key: string): string => {
  if (!key) return '';
  let cleaned = key.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_ANON_KEY\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  return cleaned;
};

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabaseUrl = sanitizeSupabaseUrl(rawSupabaseUrl);
export const supabaseAnonKey = sanitizeAnonKey(rawSupabaseAnonKey);

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'https://your-project-id.supabase.co' &&
  supabaseAnonKey !== 'your-anon-public-key'
);

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createClient('https://placeholder.supabase.co', 'placeholder-anon-key', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

