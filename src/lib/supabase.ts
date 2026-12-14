import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Normalizes and sanitizes the Supabase project URL.
 *
 * Supabase requires the base project origin (e.g. `https://<ref>.supabase.co`).
 * Strips accidental env prefixes, surrounding quotes, `/rest/v1`, `/auth/v1`,
 * and trailing slashes so Auth and Database calls always target the root project URL.
 */
export const sanitizeSupabaseUrl = (url: string): string => {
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
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
  } catch {
    return '';
  }
};

export const sanitizeAnonKey = (key: string): string => {
  if (!key) return '';
  let cleaned = key.trim();
  cleaned = cleaned.replace(/^(?:VITE_)?SUPABASE_ANON_KEY\s*=\s*/i, '').trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  return cleaned;
};

function isValidSupabasePair(url: string, anonKey: string): boolean {
  return Boolean(
    url &&
      anonKey &&
      url !== 'https://your-project-id.supabase.co' &&
      anonKey !== 'your-anon-public-key'
  );
}

function buildSupabaseClient(url: string, anonKey: string, configured: boolean): SupabaseClient {
  if (configured) {
    return createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return createClient('https://placeholder.supabase.co', 'placeholder-anon-key', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const DEFAULT_VITE_SUPABASE_URL = 'https://ptuyangtiuhppxtwkdcy.supabase.co/rest/v1/';
const initialUrl = sanitizeSupabaseUrl(
  (import.meta as any).env?.VITE_SUPABASE_URL || DEFAULT_VITE_SUPABASE_URL
);
const initialAnonKey = sanitizeAnonKey((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '');
const initialConfigured = isValidSupabasePair(initialUrl, initialAnonKey);

let activeUrl = initialUrl;
let activeAnonKey = initialAnonKey;
let activeConfigured = initialConfigured;
let activeClient: SupabaseClient = buildSupabaseClient(activeUrl, activeAnonKey, activeConfigured);

export let supabaseUrl = activeUrl;
export let supabaseAnonKey = activeAnonKey;
export let isSupabaseConfigured = activeConfigured;

export function getSupabaseUrl(): string {
  return activeUrl;
}

export function getSupabaseAnonKey(): string {
  return activeAnonKey;
}

export function isSupabaseReady(): boolean {
  return activeConfigured;
}

export function getSupabaseClient(): SupabaseClient {
  return activeClient;
}

/**
 * Hydrates Supabase client configuration at runtime (e.g. fetched from `/api/auth/config`
 * when `VITE_*` build-time variables were omitted in a static bundle).
 */
export function configureRuntimeSupabase(rawUrl: string, rawAnonKey: string): boolean {
  const cleanUrl = sanitizeSupabaseUrl(rawUrl);
  const cleanKey = sanitizeAnonKey(rawAnonKey);
  if (!isValidSupabasePair(cleanUrl, cleanKey)) {
    return false;
  }

  if (activeConfigured && activeUrl === cleanUrl && activeAnonKey === cleanKey) {
    return true;
  }

  activeUrl = cleanUrl;
  activeAnonKey = cleanKey;
  activeConfigured = true;
  activeClient = buildSupabaseClient(activeUrl, activeAnonKey, true);

  supabaseUrl = activeUrl;
  supabaseAnonKey = activeAnonKey;
  isSupabaseConfigured = true;
  return true;
}

// Dynamic Proxy so all existing `supabase.*` imports always target the latest active client
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const val = (activeClient as any)[prop];
    return typeof val === 'function' ? val.bind(activeClient) : val;
  },
});
