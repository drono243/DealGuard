import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import {
  supabase,
  getSupabaseUrl,
  getSupabaseAnonKey,
  isSupabaseReady,
  configureRuntimeSupabase,
  hasBuildTimeProxyPath,
} from '../lib/supabase';
import {
  AUTH_INIT_TIMEOUT_MS,
  resolveInitialSessionWithTimeout,
} from '../lib/authHelpers';
import { DbProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: DbProfile | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isEmailVerified: boolean;
  isUnreachable: boolean;
  retryConnection: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null; code?: string }>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ error: string | null; needsVerification?: boolean; message?: string }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateFullName: (fullName: string) => Promise<{ error: string | null }>;
  resendVerificationEmail: (email?: string) => Promise<{ error: string | null }>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER_KEY = 'dealguard_demo_user';
const POST_AUTH_REDIRECT_KEY = 'dealguard_post_auth_redirect';
const CONFIG_MISSING_PROD_MESSAGE =
  'Authentication is not configured for this environment yet. Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY in your Vercel Project Settings → Environment Variables and redeploy.';

export function sanitizeProtectedRedirect(target: string | null | undefined): string | null {
  if (typeof target !== 'string') return null;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/app') || trimmed.startsWith('//')) {
    return null;
  }
  return trimmed;
}

export function savePostAuthRedirect(target: string): void {
  const safe = sanitizeProtectedRedirect(target);
  if (!safe) return;
  try {
    sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, safe);
  } catch {}
}

export function peekPostAuthRedirect(): string | null {
  try {
    return sanitizeProtectedRedirect(sessionStorage.getItem(POST_AUTH_REDIRECT_KEY));
  } catch {
    return null;
  }
}

export function getAndClearPostAuthRedirect(): string {
  const safe = peekPostAuthRedirect();
  try {
    sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
  } catch {}
  return safe || '/app';
}

let runtimeConfigPromise: Promise<boolean> | null = null;
let runtimeProxyChecked = false;

async function fetchRuntimeSupabaseConfig(forceProxyCheck = false): Promise<boolean> {
  if (!forceProxyCheck && isSupabaseReady()) return true;
  if (forceProxyCheck && runtimeProxyChecked && isSupabaseReady()) return true;
  if (runtimeConfigPromise) return runtimeConfigPromise;

  runtimeConfigPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), AUTH_INIT_TIMEOUT_MS);
      try {
        const res = await fetch('/api/auth/config', {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) return isSupabaseReady();
        const data = await res.json().catch(() => null);
        if (forceProxyCheck) {
          runtimeProxyChecked = true;
        }
        if (data?.configured && typeof data?.url === 'string' && typeof data?.anonKey === 'string') {
          if (!isSupabaseReady()) {
            return configureRuntimeSupabase(data.url, data.anonKey);
          }
          // Allow runtime SUPABASE_PROXY_PATH to switch the browser client to same-origin
          // even when VITE_SUPABASE_PROXY_PATH was omitted at build time.
          const currentOrigin =
            typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
          if (
            forceProxyCheck &&
            currentOrigin &&
            data.url.startsWith(currentOrigin) &&
            data.url !== getSupabaseUrl()
          ) {
            return configureRuntimeSupabase(data.url, data.anonKey);
          }
          return true;
        }
        return isSupabaseReady();
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return isSupabaseReady();
    } finally {
      runtimeConfigPromise = null;
    }
  })();

  return runtimeConfigPromise;
}

function isNetworkFetchError(rawMessage: string | undefined): boolean {
  const lower = (rawMessage || '').trim().toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('521') ||
    lower.includes('web server is down')
  );
}

function getSupabaseHostname(): string {
  try {
    const url = getSupabaseUrl();
    if (url) {
      return new URL(url).hostname;
    }
  } catch {}
  return 'Supabase';
}

function formatServerHealthFailure(code: string, httpStatus?: number): string {
  const displayHost = getSupabaseHostname();
  switch (code) {
    case 'ORIGIN_DOWN':
      return `Authentication server (${displayHost}) is currently unreachable${httpStatus ? ` (Error ${httpStatus})` : ''}. Even if your project shows Active in the Supabase Dashboard, please pause and restore the project in Supabase Settings → General or check status.supabase.com.`;
    case 'DNS_ERROR':
      return `Authentication server domain (${displayHost}) could not be resolved in DNS. Please verify that VITE_SUPABASE_URL matches your active Supabase Project URL in Project Settings → API.`;
    case 'TIMEOUT':
      return `Authentication server (${displayHost}) timed out while responding. Please try again in a moment.`;
    case 'NOT_CONFIGURED':
      return 'Server authentication configuration is incomplete (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment variables). Add them in Vercel Project Settings → Environment Variables and redeploy.';
    default:
      return `Unable to reach authentication server (${displayHost})${httpStatus ? ` (HTTP ${httpStatus})` : ''}. Please verify your Supabase project status and try again.`;
  }
}

async function diagnoseAuthReachability(): Promise<{ ok: boolean; errorMessage?: string }> {
  const activeUrl = getSupabaseUrl();
  const activeAnonKey = getSupabaseAnonKey();

  if (!isSupabaseReady() || !activeUrl) {
    return { ok: true };
  }

  const host = getSupabaseHostname();
  let serverProbeSucceeded = false;

  // 1. Server-side health probe (distinguishes Cloudflare 521 / DNS errors from local ISP blocks)
  try {
    const serverController = new AbortController();
    const serverTimer = setTimeout(() => serverController.abort(), 5500);
    try {
      const res = await fetch('/api/health?check=auth', {
        method: 'GET',
        cache: 'no-store',
        signal: serverController.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.status !== 404 && res.status !== 429 && contentType.toLowerCase().includes('application/json')) {
        const data = await res.json();
        if (data && data.ok === false) {
          return {
            ok: false,
            errorMessage: formatServerHealthFailure(data.code, data.httpStatus),
          };
        }
        if (res.ok && data && data.ok === true) {
          serverProbeSucceeded = true;
        }
      }
    } finally {
      clearTimeout(serverTimer);
    }
  } catch {
    // Server probe unavailable; fall back to direct browser health check
  }

  // 2. Direct browser reachability check (detects local ISP DNS blocks or browser extensions)
  const clientController = new AbortController();
  const clientTimer = setTimeout(() => clientController.abort(), 4500);
  try {
    const res = await fetch(`${activeUrl}/auth/v1/health`, {
      method: 'GET',
      headers: activeAnonKey ? { apikey: activeAnonKey } : undefined,
      signal: clientController.signal,
    });

    if (!res.ok) {
      if ([521, 502, 503, 504].includes(res.status)) {
        return {
          ok: false,
          errorMessage: formatServerHealthFailure('ORIGIN_DOWN', res.status),
        };
      }
      return {
        ok: false,
        errorMessage: formatServerHealthFailure('AUTH_ERROR', res.status),
      };
    }

    return { ok: true };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return {
        ok: false,
        errorMessage: serverProbeSucceeded
          ? `Your browser timed out connecting directly to ${host}, even though the server is online. Your ISP or network may be blocking Supabase—try switching DNS to 1.1.1.1 / 8.8.8.8 or using a different network.`
          : formatServerHealthFailure('TIMEOUT'),
      };
    }

    if (serverProbeSucceeded) {
      return {
        ok: false,
        errorMessage: `Your browser or network is blocking direct connections to ${host} (common with certain ISP DNS filters or ad-blockers). Try switching DNS to 1.1.1.1 / 8.8.8.8 or using another network.`,
      };
    }

    return {
      ok: false,
      errorMessage: `Unable to reach the authentication server (${host}). Please verify that your Supabase project is active and VITE_SUPABASE_URL is correct, or check your internet connection.`,
    };
  } finally {
    clearTimeout(clientTimer);
  }
}

function formatAuthNetworkError(rawMessage: string | undefined, fallback: string): string {
  const msg = (rawMessage || '').trim();
  if (isNetworkFetchError(msg)) {
    const host = getSupabaseHostname();
    return `Unable to reach the authentication server (${host}). Please verify that your Supabase project is active and VITE_SUPABASE_URL is correct, or check your internet connection.`;
  }
  return msg || fallback;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DbProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(() => isSupabaseReady());
  const [isUnreachable, setIsUnreachable] = useState<boolean>(false);
  const retryingRef = useRef(false);
  const trackedUserIdRef = useRef<string | null>(null);

  const allowLocalDemo = !import.meta.env.PROD && !isConfigured;

  const ensureClientAuthConfigured = async (forceProxyCheck = false): Promise<boolean> => {
    if (!forceProxyCheck && isSupabaseReady()) {
      if (!isConfigured) setIsConfigured(true);
      return true;
    }
    const hydrated = await fetchRuntimeSupabaseConfig(forceProxyCheck);
    if (hydrated) {
      setIsConfigured(true);
      return true;
    }
    return false;
  };

  // Helper to fetch/create profile
  const fetchOrCreateProfile = async (currentUser: User) => {
    if (!isSupabaseReady()) {
      if (!import.meta.env.PROD) {
        setProfile({
          id: currentUser.id,
          user_id: currentUser.id,
          full_name: currentUser.user_metadata?.full_name || 'Creator',
          email: currentUser.email || '',
          created_at: new Date().toISOString(),
        });
      } else {
        setProfile(null);
      }
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error);
      }

      if (data) {
        setProfile(data as DbProfile);
      } else {
        // Create initial profile record
        const newProfile = {
          user_id: currentUser.id,
          full_name: currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || '',
          email: currentUser.email || '',
        };
        const { data: created, error: insertError } = await supabase
          .from('profiles')
          .insert(newProfile)
          .select()
          .single();

        if (!insertError && created) {
          setProfile(created as DbProfile);
        } else {
          setProfile({
            id: currentUser.id,
            user_id: currentUser.id,
            full_name: currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || '',
            email: currentUser.email || '',
            created_at: new Date().toISOString(),
          });
        }
      }
    } catch (err) {
      console.error('Failed to resolve user profile:', err);
    }
  };

  const createDemoSession = (demoUser: User): Session => ({
    access_token: `demo-token-${demoUser.id}`,
    token_type: 'bearer',
    user: demoUser,
    expires_in: 3600 * 24 * 7,
    refresh_token: `demo-refresh-${demoUser.id}`,
  } as unknown as Session);

  const attemptSessionSync = useCallback(async (isInitial: boolean) => {
    if (!isSupabaseReady()) return;
    if (retryingRef.current) return;
    retryingRef.current = true;
    try {
      const result = await resolveInitialSessionWithTimeout(
        () => supabase.auth.getSession(),
        AUTH_INIT_TIMEOUT_MS
      );

      if (result.timedOut || result.networkError) {
        setIsUnreachable(true);
        // Never clear stored session on timeout or network failure.
        if (isInitial) {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
        return;
      }

      setIsUnreachable(false);
      setSession(result.session);
      const nextUser = result.session?.user || null;
      if (nextUser) {
        trackedUserIdRef.current = nextUser.id;
        setUser(nextUser);
        // Do not block loading resolution on profile fetch.
        void fetchOrCreateProfile(nextUser);
      } else if (isInitial) {
        trackedUserIdRef.current = null;
        setUser(null);
        setProfile(null);
      }
    } finally {
      retryingRef.current = false;
      if (isInitial) {
        setLoading(false);
      }
    }
  }, []);

  const retryConnection = useCallback(() => {
    if (!isSupabaseReady()) {
      void ensureClientAuthConfigured(true).then((ready) => {
        if (ready) void attemptSessionSync(false);
      });
      return;
    }
    void attemptSessionSync(false);
  }, [attemptSessionSync]);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;

    const initAuth = async () => {
      const needsProxyCheck = typeof window !== 'undefined' && !hasBuildTimeProxyPath();
      const ready = await ensureClientAuthConfigured(needsProxyCheck);
      if (!active) return;

      if (!ready) {
        if (!import.meta.env.PROD) {
          // Local development sandbox only
          const stored = localStorage.getItem(DEMO_USER_KEY);
          if (stored) {
            try {
              const parsed = JSON.parse(stored);
              setUser(parsed);
              setSession(createDemoSession(parsed));
              setProfile({
                id: parsed.id,
                user_id: parsed.id,
                full_name: parsed.user_metadata?.full_name || 'Creator',
                email: parsed.email,
                created_at: new Date().toISOString(),
              });
            } catch {
              // ignore
            }
          }
        } else {
          // Ensure stale demo credentials never persist in production
          localStorage.removeItem(DEMO_USER_KEY);
        }
        setLoading(false);
        return;
      }

      // Clear any leftover local demo key when real Supabase is configured
      localStorage.removeItem(DEMO_USER_KEY);

      // Attach listener immediately so recovery or cross-tab sign-ins sync automatically
      const authListener = supabase.auth.onAuthStateChange(
        async (_event, newSession) => {
          if (!active) return;
          if (newSession) {
            setIsUnreachable(false);
          }
          setSession(newSession);
          const currentUser = newSession?.user || null;
          const currentUserId = currentUser?.id || null;

          if (currentUserId !== trackedUserIdRef.current) {
            trackedUserIdRef.current = currentUserId;
            setUser(currentUser);
            if (currentUser) {
              void fetchOrCreateProfile(currentUser);
            } else {
              setProfile(null);
            }
          } else if (currentUser) {
            setUser(currentUser);
          }
          setLoading(false);
        }
      );

      subscription = authListener.data.subscription;

      // Race initial getSession with a 5s timeout so first render never hangs
      const result = await resolveInitialSessionWithTimeout(
        () => supabase.auth.getSession(),
        AUTH_INIT_TIMEOUT_MS
      );
      if (!active) return;

      if (result.timedOut || result.networkError) {
        setIsUnreachable(true);
        // Never clear stored session on timeout or network failure
        setLoading(false);
        return;
      }

      setIsUnreachable(false);
      setSession(result.session);
      if (result.session?.user) {
        trackedUserIdRef.current = result.session.user.id;
        setUser(result.session.user);
        setLoading(false);
        void fetchOrCreateProfile(result.session.user);
      } else {
        setLoading(false);
      }
    };

    initAuth();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  // Keep retrying in the background while Supabase appears unreachable
  useEffect(() => {
    if (!isUnreachable || !isConfigured) return;
    const interval = setInterval(() => {
      void attemptSessionSync(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [isUnreachable, isConfigured, attemptSessionSync]);

  const signInWithEmail = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const ready = await ensureClientAuthConfigured();

    if (!ready) {
      if (import.meta.env.PROD) {
        return { error: CONFIG_MISSING_PROD_MESSAGE };
      }
      // Demo authentication (local dev only)
      const demoUser = {
        id: 'demo-user-' + normalizedEmail.replace(/[^a-zA-Z0-9]/g, ''),
        email: normalizedEmail,
        user_metadata: { full_name: normalizedEmail.split('@')[0] },
      } as unknown as User;
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      setSession(createDemoSession(demoUser));
      setProfile({
        id: demoUser.id,
        user_id: demoUser.id,
        full_name: demoUser.user_metadata?.full_name || 'Creator',
        email: normalizedEmail,
        created_at: new Date().toISOString(),
      });
      return { error: null };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 503 && data?.code !== 'AUTH_NOT_CONFIGURED') {
          const diag = await diagnoseAuthReachability();
          if (!diag.ok && diag.errorMessage) {
            return { error: diag.errorMessage };
          }
        }
        return {
          error: data?.error || 'Unable to sign in. Please check your credentials.',
          code: data?.code,
        };
      }

      if (data?.session?.access_token && data?.session?.refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionErr) {
          return { error: sessionErr.message || 'Failed to establish login session.' };
        }
        if (data.user) {
          setUser(data.user);
          await fetchOrCreateProfile(data.user);
        }
      }

      return { error: null };
    } catch (err: unknown) {
      const rawMsg = (err as Error)?.message;
      if (isNetworkFetchError(rawMsg)) {
        const diag = await diagnoseAuthReachability();
        if (!diag.ok && diag.errorMessage) {
          return { error: diag.errorMessage };
        }
      }
      return { error: formatAuthNetworkError(rawMsg, 'Unable to sign in. Please check your credentials.') };
    }
  };

  const signUpWithEmail = async (fullName: string, email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const ready = await ensureClientAuthConfigured();

    if (!ready) {
      if (import.meta.env.PROD) {
        return { error: CONFIG_MISSING_PROD_MESSAGE };
      }
      // Demo signup (local dev only)
      const demoUser = {
        id: 'demo-user-' + Math.random().toString(36).substring(2, 9),
        email: trimmedEmail,
        user_metadata: { full_name: trimmedName },
      } as unknown as User;
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      setSession(createDemoSession(demoUser));
      setProfile({
        id: demoUser.id,
        user_id: demoUser.id,
        full_name: trimmedName,
        email: trimmedEmail,
        created_at: new Date().toISOString(),
      });
      return { error: null, needsVerification: false };
    }

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 503 && data?.code !== 'AUTH_NOT_CONFIGURED') {
          const diag = await diagnoseAuthReachability();
          if (!diag.ok && diag.errorMessage) {
            return { error: diag.errorMessage };
          }
        }
        return { error: data?.error || 'Failed to create account.' };
      }

      if (data?.session?.access_token && data?.session?.refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionErr) {
          return { error: sessionErr.message || 'Account created, but failed to initialize session.' };
        }
        if (data.user) {
          setUser(data.user);
          await fetchOrCreateProfile(data.user);
        }
        return { error: null, needsVerification: false };
      }

      return {
        error: null,
        needsVerification: true,
        message: typeof data?.message === 'string' ? data.message : undefined,
      };
    } catch (err: unknown) {
      const rawMsg = (err as Error)?.message;
      if (isNetworkFetchError(rawMsg)) {
        const diag = await diagnoseAuthReachability();
        if (!diag.ok && diag.errorMessage) {
          return { error: diag.errorMessage };
        }
      }
      return { error: formatAuthNetworkError(rawMsg, 'Failed to create account.') };
    }
  };

  const signInWithGoogle = async () => {
    const ready = await ensureClientAuthConfigured();

    if (!ready) {
      if (import.meta.env.PROD) {
        return { error: CONFIG_MISSING_PROD_MESSAGE };
      }
      const demoUser = {
        id: 'demo-google-user',
        email: 'creator@gmail.com',
        user_metadata: { full_name: 'Google Creator' },
      } as unknown as User;
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      setSession(createDemoSession(demoUser));
      setProfile({
        id: demoUser.id,
        user_id: demoUser.id,
        full_name: 'Google Creator',
        email: 'creator@gmail.com',
        created_at: new Date().toISOString(),
      });
      return { error: null };
    }

    try {
      // Pre-check Supabase Auth availability before triggering a full-page browser redirect
      const health = await diagnoseAuthReachability();
      if (!health.ok) {
        setIsUnreachable(true);
        return { error: health.errorMessage || 'Authentication server is currently unavailable.' };
      }
      setIsUnreachable(false);

      const intendedTarget = peekPostAuthRedirect() || '/app';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${intendedTarget}`,
        },
      });

      if (error) {
        return { error: formatAuthNetworkError(error.message, 'Failed to initialize Google OAuth.') };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: formatAuthNetworkError((err as Error).message, 'Failed to initialize Google OAuth.') };
    }
  };

  const signOut = async () => {
    if (isSupabaseReady()) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(DEMO_USER_KEY);
    try {
      sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    } catch {}
    setUser(null);
    setProfile(null);
    setSession(null);
  };

  const updateFullName = async (fullName: string) => {
    if (!user) return { error: 'Not authenticated' };
    const ready = await ensureClientAuthConfigured();

    if (!ready) {
      if (import.meta.env.PROD) {
        return { error: CONFIG_MISSING_PROD_MESSAGE };
      }
      const updatedUser = {
        ...user,
        user_metadata: { ...user.user_metadata, full_name: fullName },
      };
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(updatedUser));
      setUser(updatedUser as User);
      if (profile) {
        setProfile({ ...profile, full_name: fullName });
      }
      return { error: null };
    }

    try {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('user_id', user.id);

      if (profileError) {
        return { error: profileError.message };
      }

      await supabase.auth.updateUser({
        data: { full_name: fullName },
      });

      setProfile((prev) => (prev ? { ...prev, full_name: fullName } : null));
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to update profile name.' };
    }
  };

  const isEmailVerified: boolean = !user
    ? false
    : allowLocalDemo
    ? true
    : Boolean(
        user.email_confirmed_at ||
        (user as any).confirmed_at ||
        user.app_metadata?.provider === 'google'
      );

  const resendVerificationEmail = async (email?: string): Promise<{ error: string | null }> => {
    const targetEmail = (email || user?.email || '').trim().toLowerCase();
    if (!targetEmail) {
      return { error: 'No email address provided.' };
    }
    const ready = await ensureClientAuthConfigured();
    if (!ready) {
      return !import.meta.env.PROD
        ? { error: null }
        : { error: CONFIG_MISSING_PROD_MESSAGE };
    }
    try {
      const res = await fetch('/api/auth/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { error: data?.error || 'Failed to resend verification email.' };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: formatAuthNetworkError((err as Error).message, 'Failed to resend verification email.') };
    }
  };

  const refreshUser = async () => {
    if (!isSupabaseReady()) return;
    try {
      const { data: { user: freshUser } } = await supabase.auth.getUser();
      if (freshUser) {
        setUser(freshUser);
        await fetchOrCreateProfile(freshUser);
      }
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        isConfigured,
        isEmailVerified,
        isUnreachable,
        retryConnection,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        updateFullName,
        resendVerificationEmail,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
