import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { SubscriptionStatusResponse } from '../types';
import { openRazorpayCheckout } from '../lib/razorpay';

interface SubscriptionContextType {
  subscription: SubscriptionStatusResponse | null;
  loading: boolean;
  isPremium: boolean;
  trialDaysRemaining: number | null;
  startTrial: (cycle?: 'monthly' | 'yearly') => Promise<{ success: boolean; error?: string }>;
  cancelUserSubscription: () => Promise<{ success: boolean; error?: string }>;
  refreshSubscription: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, session } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(user));

  const getAuthHeaders = useCallback(() => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session?.access_token]);

  const refreshSubscription = useCallback(async () => {
    if (!user || !session?.access_token) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/subscription/status', {
        headers: getAuthHeaders(),
      });

      if (res.ok) {
        const data: SubscriptionStatusResponse = await res.json();
        setSubscription(data);
      } else {
        // Fallback when subscription record doesn't exist yet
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
    } catch (err) {
      console.error('Failed to fetch subscription status:', err);
    } finally {
      setLoading(false);
    }
  }, [user, session?.access_token, getAuthHeaders]);

  useEffect(() => {
    if (user && session?.access_token) {
      refreshSubscription();
    } else {
      setSubscription(null);
      setLoading(false);
    }
  }, [user, session?.access_token, refreshSubscription]);

  const startTrial = async (cycle: 'monthly' | 'yearly' = 'monthly'): Promise<{ success: boolean; error?: string }> => {
    if (!user || !session?.access_token) {
      return { success: false, error: 'Please log in to start your trial.' };
    }

    try {
      setLoading(true);

      // 1. Request subscription creation from backend
      const createRes = await fetch('/api/subscription/create', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ billingCycle: cycle }),
      });

      // Safely read raw text first to prevent JSON parse crashes if server returns HTML or text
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
        const technicalError = createData?.details || createData?.error || 'Failed to initiate trial subscription';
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

      // 2. Open Razorpay Checkout modal for user to authorize mandate
      const planDisplayName = createData.planName || (cycle === 'yearly' ? 'DealGuard Pro (Yearly)' : 'DealGuard Pro');
      const authResult = await openRazorpayCheckout({
        keyId,
        subscriptionId,
        planName: planDisplayName,
        userEmail: user.email || '',
        userName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Creator',
      });

      // 3. Send authorization tokens to backend for cryptographic signature verification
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
        throw new Error('Failed to verify subscription authorization.');
      }

      if (!verifyRes.ok) {
        throw new Error(verifyData?.error || 'Failed to verify subscription authorization.');
      }

      // 4. Refresh status from database
      await refreshSubscription();
      return { success: true };
    } catch (err: any) {
      console.error('Error starting subscription trial:', err);
      return { success: false, error: err.message || 'Subscription failed.' };
    } finally {
      setLoading(false);
    }
  };

  const cancelUserSubscription = async (): Promise<{ success: boolean; error?: string }> => {
    if (!user || !session?.access_token) {
      return { success: false, error: 'Authentication required' };
    }

    try {
      setLoading(true);
      const res = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: getAuthHeaders(),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to cancel subscription.');
      }

      await refreshSubscription();
      return { success: true };
    } catch (err: any) {
      console.error('Cancellation error:', err);
      return { success: false, error: err.message || 'Cancellation failed.' };
    } finally {
      setLoading(false);
    }
  };

  // Compute remaining trial days
  let trialDaysRemaining: number | null = null;
  if (subscription?.status === 'TRIALING' && subscription.trialEnd) {
    const diff = new Date(subscription.trialEnd).getTime() - Date.now();
    trialDaysRemaining = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        loading,
        isPremium: Boolean(subscription?.isPremium),
        trialDaysRemaining,
        startTrial,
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
