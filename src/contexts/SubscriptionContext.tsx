import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { SubscriptionStatusResponse } from '../types';
import { openRazorpayCheckout } from '../lib/razorpay';

export type TrialActivationPhase = 'idle' | 'initiating' | 'checkout' | 'verifying' | 'confirming' | 'confirmed';

interface SubscriptionContextType {
  subscription: SubscriptionStatusResponse | null;
  loading: boolean;
  isPremium: boolean;
  trialDaysRemaining: number | null;
  trialRemainingLabel: string | null;
  startTrial: (
    cycle?: 'monthly' | 'yearly',
    onPhaseChange?: (phase: TrialActivationPhase) => void
  ) => Promise<{ success: boolean; error?: string }>;
  startCardlessTrial: () => Promise<{ success: boolean; error?: string }>;
  upgradeSubscription: (
    cycle?: 'monthly' | 'yearly',
    onPhaseChange?: (phase: TrialActivationPhase) => void
  ) => Promise<{ success: boolean; error?: string }>;
  cancelUserSubscription: () => Promise<{ success: boolean; error?: string }>;
  refreshSubscription: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, session, loading: authLoading } = useAuth();
  
  // Optimistically hydrate verified trial from local cache to avoid screen flicker and premature redirect
  const [subscription, setSubscription] = useState<SubscriptionStatusResponse | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('dealguard_sub_')) {
          const cachedStr = localStorage.getItem(key);
          if (cachedStr) {
            const cached: SubscriptionStatusResponse = JSON.parse(cachedStr);
            const trialValid = cached.trialEnd && new Date(cached.trialEnd).getTime() > Date.now();
            const periodValid = cached.currentPeriodEnd && new Date(cached.currentPeriodEnd).getTime() > Date.now();
            const isStillActive = trialValid || periodValid || cached.status === 'ACTIVE' || cached.status === 'TRIALING';
            if (cached.isPremium && isStillActive) {
              return cached;
            }
          }
        }
      }
    } catch {}
    return null;
  });

  const [bootstrapping, setBootstrapping] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const setLoading = setActionLoading;
  // Route gating only blocks during initial auth and cold bootstrap check, never during background refresh or tab switches
  const loading = authLoading || bootstrapping;

  // Stable ref for the latest access token to prevent dependency churn
  const sessionTokenRef = useRef<string | undefined>(session?.access_token);
  sessionTokenRef.current = session?.access_token;
  useEffect(() => {
    sessionTokenRef.current = session?.access_token;
  }, [session?.access_token]);

  const getAuthHeaders = useCallback(() => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = session?.access_token || sessionTokenRef.current;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, [session?.access_token]);

  const refreshSubscription = useCallback(async () => {
    if (!user) {
      setSubscription(null);
      return;
    }

    try {
      const res = await fetch('/api/subscription/status', {
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        const data: SubscriptionStatusResponse = await res.json();
        setSubscription(data);
        try {
          localStorage.setItem(`dealguard_sub_${user.id}`, JSON.stringify(data));
        } catch {}
      } else {
        // Fallback to local cache only if network failed (offline resilience)
        let restored = false;
        try {
          const cachedStr = localStorage.getItem(`dealguard_sub_${user.id}`);
          if (cachedStr) {
            const cached: SubscriptionStatusResponse = JSON.parse(cachedStr);
            setSubscription(cached);
            restored = true;
          }
        } catch {}

        if (!restored) {
          setSubscription({
            status: 'NO_SUBSCRIPTION',
            rawStatus: null,
            isPremium: false,
            trialEnd: null,
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            subscriptionId: null,
            planName: 'DealGuard Pro',
            amount: 399,
            hasUsedTrial: false,
          });
        }
      }
    } catch (err) {
      console.error('Failed to fetch subscription status:', err);
    }
  }, [user?.id, getAuthHeaders]);

  useEffect(() => {
    // If auth is still loading, wait before evaluating subscription
    if (authLoading) return;

    if (!user) {
      setSubscription(null);
      setBootstrapping(false);
      return;
    }

    // Try user-specific cached subscription immediately to avoid any screen flicker or blocking delay
    let hasLocalCache = false;
    try {
      const cachedStr = localStorage.getItem(`dealguard_sub_${user.id}`);
      if (cachedStr) {
        const cached: SubscriptionStatusResponse = JSON.parse(cachedStr);
        setSubscription(cached);
        hasLocalCache = true;
      }
    } catch {}

    // If local cache already exists, unblock initial screen immediately
    if (hasLocalCache) {
      setBootstrapping(false);
    }

    let isMounted = true;
    const initSub = async () => {
      try {
        await refreshSubscription();
      } finally {
        if (isMounted) {
          setBootstrapping(false);
        }
      }
    };

    initSub();

    return () => {
      isMounted = false;
    };
  }, [authLoading, user?.id, refreshSubscription]);

  const startCardlessTrial = async (): Promise<{ success: boolean; error?: string }> => {
    if (!user || !sessionTokenRef.current) {
      return { success: false, error: 'Please log in to start your trial.' };
    }

    try {
      setActionLoading(true);
      const res = await fetch('/api/subscription/trial', {
        method: 'POST',
        headers: getAuthHeaders(),
      });

      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        throw new Error('Server returned an unexpected response. Please try again.');
      }

      if (!res.ok) {
        throw new Error(data?.details || data?.error || 'Failed to activate free trial.');
      }

      const activeSub: SubscriptionStatusResponse = data?.subscription || {
        status: 'TRIALING',
        rawStatus: 'trialing',
        isPremium: true,
        trialEnd: data?.trialEnd || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        subscriptionId: null,
        planName: 'DealGuard Pro (7-Day Trial)',
        amount: 399,
        hasUsedTrial: true,
      };

      setSubscription(activeSub);
      try {
        localStorage.setItem(`dealguard_sub_${user.id}`, JSON.stringify(activeSub));
      } catch {}

      return { success: true };
    } catch (err: any) {
      console.error('Error starting cardless trial:', err);
      return { success: false, error: err.message || 'Trial activation failed.' };
    } finally {
      setActionLoading(false);
    }
  };

  const upgradeSubscription = async (
    cycle: 'monthly' | 'yearly' = 'monthly',
    onPhaseChange?: (phase: TrialActivationPhase) => void
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user || !sessionTokenRef.current) {
      return { success: false, error: 'Please log in to upgrade.' };
    }

    try {
      setActionLoading(true);
      onPhaseChange?.('initiating');

      // 1. Request paid subscription creation from backend
      const createRes = await fetch('/api/subscription/create', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ billingCycle: cycle, action: 'paid' }),
      });

      const rawText = await createRes.text();
      let createData: any = null;
      try {
        createData = rawText ? JSON.parse(rawText) : {};
      } catch (parseErr) {
        console.error('[DealGuard API Non-JSON Response]', {
          status: createRes.status,
          statusText: createRes.statusText,
          rawResponse: rawText,
        });

        if (createRes.status === 401) {
          throw new Error('Your login session has expired. Please log out and sign back in.');
        }
        if (createRes.status === 404) {
          throw new Error('Subscription API endpoint not found. Please verify deployment configuration.');
        }
        if (createRes.status >= 500) {
          throw new Error('The payment server encountered an error (500). Please check your environment variables and logs.');
        }
        throw new Error(`Server returned unexpected response (HTTP ${createRes.status}). Please try again.`);
      }

      if (!createRes.ok) {
        const technicalError = createData?.details || createData?.error || 'Failed to initiate subscription upgrade';
        if (
          technicalError.includes('RAZORPAY_KEY_ID') ||
          technicalError.includes('RAZORPAY_KEY_SECRET') ||
          technicalError.includes('API credentials')
        ) {
          console.error('[DealGuard Subscriptions] Missing keys:', technicalError);
          throw new Error('Payment gateway configuration is missing (RAZORPAY_KEY_ID / SECRET). Please add your Razorpay API keys in environment settings.');
        }
        if (technicalError.includes('Plan ID is missing') || technicalError.includes('RAZORPAY_')) {
          console.error('[DealGuard Subscriptions] Missing Plan:', technicalError);
          throw new Error(technicalError);
        }
        throw new Error(technicalError);
      }

      const subscriptionId = createData.subscriptionId;
      const keyId =
        createData.keyId ||
        (typeof import.meta !== 'undefined' && import.meta.env?.VITE_RAZORPAY_KEY_ID) ||
        '';

      if (!keyId) {
        throw new Error('Payment gateway key is not available. Please verify configuration.');
      }

      // 2. Open Razorpay Checkout modal for user to pay
      onPhaseChange?.('checkout');
      const planDisplayName = createData.planName || (cycle === 'yearly' ? 'DealGuard Pro (Yearly)' : 'DealGuard Pro');
      const authResult = await openRazorpayCheckout({
        keyId,
        subscriptionId,
        planName: planDisplayName,
        userEmail: user.email || '',
        userName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Creator',
      });

      // 3. Send authorization tokens to backend for cryptographic signature verification
      onPhaseChange?.('verifying');
      const verifyRes = await fetch('/api/subscription/verify', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          paymentId: authResult.paymentId,
          subscriptionId: authResult.subscriptionId,
          signature: authResult.signature,
        }),
      });

      const verifyRawText = await verifyRes.text();
      let verifyData: any = null;
      try {
        verifyData = verifyRawText ? JSON.parse(verifyRawText) : {};
      } catch {
        throw new Error('Failed to verify subscription payment.');
      }

      if (!verifyRes.ok) {
        throw new Error(verifyData?.error || 'Payment signature verification failed.');
      }

      // 4. Verification confirmed by backend!
      onPhaseChange?.('confirming');
      let confirmedSub: SubscriptionStatusResponse = verifyData?.subscription;
      let isConfirmedActive = Boolean(confirmedSub?.isPremium);

      const MAX_RETRIES = 4;
      const RETRY_DELAY_MS = 400;

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const statusRes = await fetch('/api/subscription/status', {
            headers: getAuthHeaders(),
          });
          if (statusRes.ok) {
            const statusData: SubscriptionStatusResponse = await statusRes.json();
            if (statusData?.isPremium) {
              confirmedSub = statusData;
              isConfirmedActive = true;
              break;
            }
          }
        } catch (fetchErr) {
          console.warn(`[DealGuard] Subscription sync poll attempt ${attempt} notice:`, fetchErr);
        }

        if (attempt < MAX_RETRIES && !isConfirmedActive) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        }
      }

      // Construct verified subscription state
      const finalSubscription: SubscriptionStatusResponse = {
        status: confirmedSub?.status || 'ACTIVE',
        rawStatus: confirmedSub?.rawStatus || 'active',
        isPremium: true,
        trialEnd: null,
        currentPeriodEnd: confirmedSub?.currentPeriodEnd || new Date(Date.now() + (cycle === 'yearly' ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString(),
        cancelAtPeriodEnd: Boolean(confirmedSub?.cancelAtPeriodEnd),
        subscriptionId: confirmedSub?.subscriptionId || authResult.subscriptionId,
        planName: confirmedSub?.planName || (cycle === 'yearly' ? 'DealGuard Pro (Yearly)' : 'DealGuard Pro'),
        amount: confirmedSub?.amount || (cycle === 'yearly' ? 3599 : 399),
        hasUsedTrial: true,
      };

      // Synchronously set local state and cache
      setSubscription(finalSubscription);
      try {
        localStorage.setItem(`dealguard_sub_${user.id}`, JSON.stringify(finalSubscription));
      } catch {}

      onPhaseChange?.('confirmed');
      return { success: true };
    } catch (err: any) {
      console.error('Error upgrading subscription:', err);
      return { success: false, error: err.message || 'Subscription failed.' };
    } finally {
      setActionLoading(false);
    }
  };

  const startTrial = async (
    cycle: 'monthly' | 'yearly' = 'monthly',
    onPhaseChange?: (phase: TrialActivationPhase) => void
  ): Promise<{ success: boolean; error?: string }> => {
    // If eligible for free trial (trial not used yet), activate cardless trial immediately
    if (!subscription?.hasUsedTrial) {
      return startCardlessTrial();
    }
    // If trial was already used, route to paid upgrade flow with Razorpay
    return upgradeSubscription(cycle, onPhaseChange);
  };

  const cancelUserSubscription = async (): Promise<{ success: boolean; error?: string }> => {
    if (!user || !sessionTokenRef.current) {
      return { success: false, error: 'Authentication required' };
    }

    try {
      setActionLoading(true);
      const res = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: getAuthHeaders(),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to cancel subscription.');
      }

      // Immediately sync state with the updated subscription from server
      if (data.subscription) {
        setSubscription(data.subscription);
        try {
          localStorage.setItem(`dealguard_sub_${user.id}`, JSON.stringify(data.subscription));
        } catch {}
      } else {
        await refreshSubscription();
      }

      return { success: true };
    } catch (err: any) {
      console.error('Cancellation error:', err);
      return { success: false, error: err.message || 'Cancellation failed.' };
    } finally {
      setActionLoading(false);
    }
  };

  // Compute remaining trial time
  let trialDaysRemaining: number | null = null;
  let trialRemainingLabel: string | null = null;

  if (subscription?.status === 'TRIALING' && subscription.trialEnd) {
    const diff = new Date(subscription.trialEnd).getTime() - Date.now();
    if (diff <= 0) {
      trialDaysRemaining = 0;
      trialRemainingLabel = 'Trial expired';
    } else {
      const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
      trialDaysRemaining = days;
      if (days > 1) {
        trialRemainingLabel = `${days} days left in your free trial`;
      } else {
        const hours = Math.max(1, Math.ceil(diff / (1000 * 60 * 60)));
        if (hours > 1) {
          trialRemainingLabel = `${hours} hours left in your free trial`;
        } else {
          trialRemainingLabel = 'Less than 1 hour left in your free trial';
        }
      }
    }
  }

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        loading,
        isPremium: Boolean(subscription?.isPremium),
        trialDaysRemaining,
        trialRemainingLabel,
        startTrial,
        startCardlessTrial,
        upgradeSubscription,
        cancelUserSubscription,
        refreshSubscription,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
