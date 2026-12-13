import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase, supabaseUrl, supabaseAnonKey, isSupabaseConfigured } from '../lib/supabase';
import { DbProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: DbProfile | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isEmailVerified: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<{ error: string | null; needsVerification?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateFullName: (fullName: string) => Promise<{ error: string | null }>;
  resendVerificationEmail: (email?: string) => Promise<{ error: string | null }>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER_KEY = 'dealguard_demo_user';
const ALLOW_LOCAL_DEMO = !import.meta.env.PROD && !isSupabaseConfigured;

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
    if (supabaseUrl) {
      return new URL(supabaseUrl).hostname;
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
  if (!isSupabaseConfigured || !supabaseUrl) {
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
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      method: 'GET',
      headers: supabaseAnonKey ? { apikey: supabaseAnonKey } : undefined,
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

  // Helper to fetch/create profile
  const fetchOrCreateProfile = async (currentUser: User) => {
    if (ALLOW_LOCAL_DEMO) {
      setProfile({
        id: currentUser.id,
        user_id: currentUser.id,
        full_name: currentUser.user_metadata?.full_name || 'Creator',
        email: currentUser.email || '',
        created_at: new Date().toISOString(),
      });
      return;
    }

    if (!isSupabaseConfigured) {
      setProfile(null);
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
          full_name: currentUser.user_metadata?.full_name || '',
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
            full_name: currentUser.user_metadata?.full_name || '',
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

  useEffect(() => {
    if (!isSupabaseConfigured) {
      if (ALLOW_LOCAL_DEMO) {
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

    // Real Supabase session initialization
    let trackedUserId: string | null = null;

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      if (currentSession?.user) {
        trackedUserId = currentSession.user.id;
        setUser(currentSession.user);
        fetchOrCreateProfile(currentSession.user);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        setSession(newSession);
        const currentUser = newSession?.user || null;
        const currentUserId = currentUser?.id || null;

        // Only update user state and profile if the user identity has actually changed
        if (currentUserId !== trackedUserId) {
          trackedUserId = currentUserId;
          setUser(currentUser);
          if (currentUser) {
            await fetchOrCreateProfile(currentUser);
          } else {
            setProfile(null);
          }
        } else if (currentUser && !user) {
          setUser(currentUser);
        }
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!isSupabaseConfigured) {
      if (!ALLOW_LOCAL_DEMO) {
        return { error: 'Authentication service is not configured for this environment.' };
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
        return { error: data?.error || 'Unable to sign in. Please check your credentials.' };
      }

      if (data?.session?.access_token && data?.session?.refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        if (sessionErr) {
          return { error: sessionErr.message || 'Failed to establish login session.' };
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

    if (!isSupabaseConfigured) {
      if (!ALLOW_LOCAL_DEMO) {
        return { error: 'Authentication service is not configured for this environment.' };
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

      return { error: null, needsVerification: true };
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
    if (!isSupabaseConfigured) {
      if (!ALLOW_LOCAL_DEMO) {
        return { error: 'Authentication service is not configured for this environment.' };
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
        return { error: health.errorMessage || 'Authentication server is currently unavailable.' };
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/app`,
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
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(DEMO_USER_KEY);
    setUser(null);
    setProfile(null);
    setSession(null);
  };

  const updateFullName = async (fullName: string) => {
    if (!user) return { error: 'Not authenticated' };

    if (!isSupabaseConfigured) {
      if (!ALLOW_LOCAL_DEMO) {
        return { error: 'Authentication service is not configured for this environment.' };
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
      // Update in Supabase profiles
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
    : ALLOW_LOCAL_DEMO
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
    if (!isSupabaseConfigured) {
      return ALLOW_LOCAL_DEMO
        ? { error: null }
        : { error: 'Authentication service is not configured for this environment.' };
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
    if (!isSupabaseConfigured) return;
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
        isConfigured: isSupabaseConfigured,
        isEmailVerified,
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
