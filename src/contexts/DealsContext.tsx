import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { DbDeal, PaymentStatus, DealStatus, UsageType } from '../types';

interface DealInput {
  brand_name: string;
  deal_amount: number;
  currency?: string;
  deliverables?: string;
  payment_due_date?: string | null;
  payment_status?: PaymentStatus;
  usage_start_date?: string | null;
  usage_end_date?: string | null;
  usage_type?: UsageType;
  follow_up_date?: string | null;
  deal_status?: DealStatus;
  notes?: string;
}

interface DealsContextType {
  deals: DbDeal[];
  loading: boolean;
  error: string | null;
  metrics: {
    outstandingAmount: number;
    overdueCount: number;
    overdueAmount: number;
    paidAmount: number;
    usageExpiringCount: number;
    followUpsCount: number;
    activeDealsCount: number;
  };
  addDeal: (deal: DealInput) => Promise<{ data: DbDeal | null; error: string | null }>;
  updateDeal: (id: string, deal: Partial<DealInput>) => Promise<{ error: string | null }>;
  deleteDeal: (id: string) => Promise<{ error: string | null }>;
  markFollowUpDone: (id: string) => Promise<{ error: string | null }>;
  refreshDeals: () => Promise<void>;
}

const DealsContext = createContext<DealsContextType | undefined>(undefined);

export const DealsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, session } = useAuth();
  const [deals, setDeals] = useState<DbDeal[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const getStorageKey = (userId: string) => `dealguard_deals_${userId}`;

  // Fetch deals for the authenticated user
  const fetchDeals = useCallback(async () => {
    if (!user) {
      setDeals([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    if (!isSupabaseConfigured) {
      // Local demo storage fallback
      const stored = localStorage.getItem(getStorageKey(user.id));
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setDeals(parsed);
        } catch {
          setDeals([]);
        }
      } else {
        // Initial clean state for new user
        setDeals([]);
      }
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchErr } = await supabase
        .from('deals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchErr) {
        setError(fetchErr.message);
      } else if (data) {
        // Automatically check if pending payment has passed due date
        const todayStr = new Date().toISOString().split('T')[0];
        const normalized = data.map((d: DbDeal) => {
          if (
            d.payment_status === 'pending' &&
            d.payment_due_date &&
            d.payment_due_date < todayStr
          ) {
            return { ...d, payment_status: 'overdue' as PaymentStatus };
          }
          return d;
        });
        setDeals(normalized);
      }
    } catch (err: unknown) {
      setError((err as Error).message || 'Failed to load deals.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchDeals();
  }, [fetchDeals]);

  // Compute live metrics
  const todayStr = new Date().toISOString().split('T')[0];

  const outstandingDeals = deals.filter(
    (d) => d.payment_status === 'pending' || d.payment_status === 'overdue'
  );
  const outstandingAmount = outstandingDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  const overdueDeals = deals.filter(
    (d) =>
      d.payment_status === 'overdue' ||
      (d.payment_status === 'pending' && d.payment_due_date && d.payment_due_date < todayStr)
  );
  const overdueCount = overdueDeals.length;
  const overdueAmount = overdueDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  const paidDeals = deals.filter((d) => d.payment_status === 'paid');
  const paidAmount = paidDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  // Usage expiring: within next 30 days and end date >= today
  const usageExpiringCount = deals.filter((d) => {
    if (!d.usage_end_date || d.usage_type === 'none') return false;
    const diffTime = new Date(d.usage_end_date).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  }).length;

  // Follow-ups: deals with follow_up_date <= today and active
  const followUpsCount = deals.filter((d) => {
    if (!d.follow_up_date || d.deal_status === 'completed' || d.deal_status === 'cancelled') return false;
    return d.follow_up_date <= todayStr;
  }).length;

  const activeDealsCount = deals.filter((d) => d.deal_status === 'active').length;

  // Helper to validate deal data
  const validateDealInput = async (input: Partial<DealInput>): Promise<string | null> => {
    // Client-side date check
    if (input.usage_start_date && input.usage_end_date) {
      if (input.usage_end_date < input.usage_start_date) {
        return 'Usage end date cannot be earlier than usage start date.';
      }
    }

    // Call server validation API
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const res = await fetch('/api/deals/validate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          brand_name: input.brand_name || 'Brand',
          deal_amount: input.deal_amount,
          currency: input.currency,
          deliverables: input.deliverables,
          payment_status: input.payment_status,
          deal_status: input.deal_status,
          notes: input.notes,
          usage_start_date: input.usage_start_date,
          usage_end_date: input.usage_end_date,
          usage_type: input.usage_type,
          payment_due_date: input.payment_due_date,
          follow_up_date: input.follow_up_date,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return data.error || 'Deal validation failed on server.';
      }
    } catch {
      // If offline or dev network glitch, rely on client validation
    }

    return null;
  };

  // Add Deal
  const addDeal = async (input: DealInput) => {
    if (!user) return { data: null, error: 'User is not logged in.' };

    const validationError = await validateDealInput(input);
    if (validationError) {
      return { data: null, error: validationError };
    }

    const newDealData = {
      user_id: user.id,
      brand_name: input.brand_name.trim(),
      deal_amount: Number(input.deal_amount) || 0,
      currency: input.currency || 'INR',
      deliverables: input.deliverables || '',
      payment_due_date: input.payment_due_date || null,
      payment_status: input.payment_status || 'pending',
      usage_start_date: input.usage_start_date || null,
      usage_end_date: input.usage_end_date || null,
      usage_type: input.usage_type || 'none',
      follow_up_date: input.follow_up_date || null,
      deal_status: input.deal_status || 'active',
      notes: input.notes || '',
    };

    if (!isSupabaseConfigured) {
      const createdDeal: DbDeal = {
        id: 'deal_' + Math.random().toString(36).substring(2, 11),
        ...newDealData,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const updated = [createdDeal, ...deals];
      setDeals(updated);
      localStorage.setItem(getStorageKey(user.id), JSON.stringify(updated));
      return { data: createdDeal, error: null };
    }

    try {
      const { data, error: insertErr } = await supabase
        .from('deals')
        .insert(newDealData)
        .select()
        .single();

      if (insertErr) {
        return { data: null, error: insertErr.message };
      }

      setDeals((prev) => [data as DbDeal, ...prev]);
      return { data: data as DbDeal, error: null };
    } catch (err: unknown) {
      return { data: null, error: (err as Error).message || 'Failed to save deal.' };
    }
  };

  // Update Deal with explicit field allowlist (prevents mass assignment of id / user_id / created_at)
  const updateDeal = async (id: string, input: Partial<DealInput>) => {
    if (!user) return { error: 'User is not logged in.' };

    const validationError = await validateDealInput(input);
    if (validationError) {
      return { error: validationError };
    }

    const allowedPatch: Partial<DealInput> & { updated_at: string } = {
      updated_at: new Date().toISOString(),
    };
    if (input.brand_name !== undefined) allowedPatch.brand_name = String(input.brand_name).trim();
    if (input.deal_amount !== undefined) allowedPatch.deal_amount = Number(input.deal_amount);
    if (input.currency !== undefined) allowedPatch.currency = input.currency;
    if (input.deliverables !== undefined) allowedPatch.deliverables = input.deliverables;
    if (input.payment_due_date !== undefined) allowedPatch.payment_due_date = input.payment_due_date;
    if (input.payment_status !== undefined) allowedPatch.payment_status = input.payment_status;
    if (input.usage_start_date !== undefined) allowedPatch.usage_start_date = input.usage_start_date;
    if (input.usage_end_date !== undefined) allowedPatch.usage_end_date = input.usage_end_date;
    if (input.usage_type !== undefined) allowedPatch.usage_type = input.usage_type;
    if (input.follow_up_date !== undefined) allowedPatch.follow_up_date = input.follow_up_date;
    if (input.deal_status !== undefined) allowedPatch.deal_status = input.deal_status;
    if (input.notes !== undefined) allowedPatch.notes = input.notes;

    if (!isSupabaseConfigured) {
      const updated = deals.map((d) =>
        d.id === id
          ? {
              ...d,
              ...allowedPatch,
            }
          : d
      );
      setDeals(updated);
      localStorage.setItem(getStorageKey(user.id), JSON.stringify(updated));
      return { error: null };
    }

    try {
      const { error: updateErr } = await supabase
        .from('deals')
        .update(allowedPatch)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateErr) {
        return { error: updateErr.message };
      }

      setDeals((prev) =>
        prev.map((d) => (d.id === id ? ({ ...d, ...allowedPatch } as DbDeal) : d))
      );
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to update deal.' };
    }
  };

  // Delete Deal
  const deleteDeal = async (id: string) => {
    if (!user) return { error: 'User is not logged in.' };

    if (!isSupabaseConfigured) {
      const updated = deals.filter((d) => d.id !== id);
      setDeals(updated);
      localStorage.setItem(getStorageKey(user.id), JSON.stringify(updated));
      return { error: null };
    }

    try {
      const { error: deleteErr } = await supabase
        .from('deals')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteErr) {
        return { error: deleteErr.message };
      }

      setDeals((prev) => prev.filter((d) => d.id !== id));
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to delete deal.' };
    }
  };

  // Mark Follow-Up Done
  const markFollowUpDone = async (id: string) => {
    return updateDeal(id, { follow_up_date: null });
  };

  return (
    <DealsContext.Provider
      value={{
        deals,
        loading,
        error,
        metrics: {
          outstandingAmount,
          overdueCount,
          overdueAmount,
          paidAmount,
          usageExpiringCount,
          followUpsCount,
          activeDealsCount,
        },
        addDeal,
        updateDeal,
        deleteDeal,
        markFollowUpDone,
        refreshDeals: fetchDeals,
      }}
    >
      {children}
    </DealsContext.Provider>
  );
};

export const useDeals = () => {
  const context = useContext(DealsContext);
  if (!context) {
    throw new Error('useDeals must be used within a DealsProvider');
  }
  return context;
};
