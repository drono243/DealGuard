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
  let cleaned = url.trim().replace(/\/+$/, '');
  cleaned = cleaned.replace(/\/rest\/v1\/?$/, '');
  cleaned = cleaned.replace(/\/auth\/v1\/?$/, '');
  return cleaned.replace(/\/+$/, '');
};

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabaseUrl = sanitizeSupabaseUrl(rawSupabaseUrl);
export const supabaseAnonKey = rawSupabaseAnonKey.trim();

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

