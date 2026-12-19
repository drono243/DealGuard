import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  createTimeoutFetch,
  normalizeProxyPath,
  SUPABASE_FETCH_TIMEOUT_MS,
} from './authHelpers';

/**
 * Normalizes and sanitizes the Supabase project URL (direct or same-origin proxy URL).
 *
 * Accepts either a base project origin (`https://<ref>.supabase.co`) or a same-origin
 * proxy URL with a path prefix (`https://<app-origin>/sb`).
 * Strips accidental env prefixes, surrounding quotes, `/rest/v1`, `/auth/v1`,
 * and trailing slashes while preserving any proxy path prefix.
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
    let pathname = parsed.pathname.replace(/\/+$/, '');
    pathname = pathname.replace(/\/rest\/v1$/, '').replace(/\/auth\/v1$/, '').replace(/\/+$/, '');
    return parsed.origin + (pathname === '/' ? '' : pathname);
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

const timeoutFetch = createTimeoutFetch(SUPABASE_FETCH_TIMEOUT_MS);

function buildSupabaseClient(url: string, anonKey: string, configured: boolean): SupabaseClient {
  if (configured) {
    return createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        fetch: timeoutFetch,
      },
    });
  }
  return createClient('https://placeholder.supabase.co', 'placeholder-anon-key', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: timeoutFetch,
    },
  });
}

const DEFAULT_VITE_SUPABASE_URL = 'https://ptuyangtiuhppxtwkdcy.supabase.co/rest/v1/';
const buildTimeProxyPath = normalizeProxyPath(
  (import.meta as any).env?.VITE_SUPABASE_PROXY_PATH || ''
);
const browserOrigin =
  typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
const initialUrl = sanitizeSupabaseUrl(
  buildTimeProxyPath && browserOrigin
    ? `${browserOrigin}${buildTimeProxyPath}`
    : (import.meta as any).env?.VITE_SUPABASE_URL || DEFAULT_VITE_SUPABASE_URL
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

export function hasBuildTimeProxyPath(): boolean {
  return Boolean(buildTimeProxyPath);
}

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
