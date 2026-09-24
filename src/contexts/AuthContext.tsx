import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<DbProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Helper to fetch/create profile
  const fetchOrCreateProfile = async (currentUser: User) => {
    if (!isSupabaseConfigured) {
      setProfile({
        id: currentUser.id,
        user_id: currentUser.id,
        full_name: currentUser.user_metadata?.full_name || 'Creator',
        email: currentUser.email || '',
        created_at: new Date().toISOString(),
      });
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
      // Check local storage for demo user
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
      setLoading(false);
      return;
    }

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
    if (!isSupabaseConfigured) {
      // Demo authentication
      const demoUser = {
        id: 'demo-user-' + email.replace(/[^a-zA-Z0-9]/g, ''),
        email,
        user_metadata: { full_name: email.split('@')[0] },
      } as unknown as User;
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      setSession(createDemoSession(demoUser));
      setProfile({
        id: demoUser.id,
        user_id: demoUser.id,
        full_name: demoUser.user_metadata?.full_name || 'Creator',
        email,
        created_at: new Date().toISOString(),
      });
      return { error: null };
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        return { error: error.message };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Unable to sign in. Please check your credentials.' };
    }
  };

  const signUpWithEmail = async (fullName: string, email: string, password: string) => {
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!isSupabaseConfigured) {
      // Demo signup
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
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
          emailRedirectTo: `${window.location.origin}/activate`,
        },
      });

      if (error) {
        const errorMsg = error.message?.toLowerCase() || '';
        if (
          errorMsg.includes('already registered') ||
          errorMsg.includes('user already registered') ||
          errorMsg.includes('email_exists')
        ) {
          return { error: 'An account with this email already exists. Please sign in instead.' };
        }
        return { error: error.message };
      }

      // Supabase GoTrue returns an empty identities array if the email is already registered
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { error: 'An account with this email already exists. Please sign in instead.' };
      }

      const needsVerification = !data.session && !data.user?.email_confirmed_at;

      if (data.session) {
        setSession(data.session);
      }

      if (data.user) {
        setUser(data.user);
        if (data.session) {
          await fetchOrCreateProfile(data.user);
        }
      }

      return { error: null, needsVerification };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to create account.' };
    }
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured) {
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
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/app`,
        },
      });

      if (error) {
        return { error: error.message };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to initialize Google OAuth.' };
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
    : !isSupabaseConfigured
    ? true
    : Boolean(
        user.email_confirmed_at ||
        (user as any).confirmed_at ||
        user.app_metadata?.provider === 'google'
      );

  const resendVerificationEmail = async (email?: string): Promise<{ error: string | null }> => {
    const targetEmail = email || user?.email;
    if (!targetEmail) {
      return { error: 'No email address provided.' };
    }
    if (!isSupabaseConfigured) {
      return { error: null };
    }
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/activate`,
        },
      });
      if (error) {
        return { error: error.message };
      }
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to resend verification email.' };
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
