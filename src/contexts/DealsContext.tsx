import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseReady } from '../lib/supabase';
import { useAuth } from './AuthContext';
import {
  DbDeal,
  DealClosureOutcome,
  DealHistoryEvent,
  DealStatus,
  PaymentStatus,
  ReminderConfig,
  UsageType,
  WorkflowStage,
} from '../types';
import {
  createHistoryEvent,
  hydrateDeal,
  mapWorkflowToDbStatus,
  normalizeReminderConfig,
  parseDealNotesAndMeta,
  serializeDealNotesAndMeta,
  WORKFLOW_STAGE_LABELS,
} from '../lib/dealLifecycle';

export interface DealInput {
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
  workflow_stage?: WorkflowStage;
  reminder_config?: Partial<ReminderConfig>;
  history_log?: DealHistoryEvent[];
  closed_at?: string | null;
  closure_outcome?: DealClosureOutcome | null;
  closure_note?: string | null;
  renewed_from_deal_id?: string | null;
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
  logReminderPrepared: (id: string, channelLabel?: string) => Promise<{ error: string | null }>;
  closeDeal: (
    id: string,
    outcome: DealClosureOutcome,
    closureNote?: string
  ) => Promise<{ error: string | null }>;
  renewDeal: (
    sourceDeal: DbDeal,
    options: {
      deal_amount: number;
      deliverables?: string;
      usage_start_date?: string | null;
      usage_end_date?: string | null;
      payment_due_date?: string | null;
      usage_type?: UsageType;
    }
  ) => Promise<{ data: DbDeal | null; error: string | null }>;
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

    const todayStr = new Date().toISOString().split('T')[0];

    if (!isSupabaseReady()) {
      const stored = localStorage.getItem(getStorageKey(user.id));
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as DbDeal[];
          setDeals(Array.isArray(parsed) ? parsed.map((d) => hydrateDeal(d, todayStr)) : []);
        } catch {
          setDeals([]);
        }
      } else {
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
        setDeals((data as DbDeal[]).map((d) => hydrateDeal(d, todayStr)));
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
    (d) =>
      d.deal_status !== 'cancelled' &&
      (d.payment_status === 'pending' || d.payment_status === 'overdue')
  );
  const outstandingAmount = outstandingDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  const overdueDeals = deals.filter(
    (d) =>
      d.deal_status !== 'cancelled' &&
      (d.payment_status === 'overdue' ||
        (d.payment_status === 'pending' && d.payment_due_date && d.payment_due_date < todayStr))
  );
  const overdueCount = overdueDeals.length;
  const overdueAmount = overdueDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  const paidDeals = deals.filter((d) => d.payment_status === 'paid');
  const paidAmount = paidDeals.reduce((sum, d) => sum + Number(d.deal_amount || 0), 0);

  const usageExpiringCount = deals.filter((d) => {
    if (!d.usage_end_date || d.usage_type === 'none' || d.deal_status === 'cancelled') return false;
    const diffTime = new Date(d.usage_end_date).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  }).length;

  const followUpsCount = deals.filter((d) => {
    if (!d.follow_up_date || d.deal_status === 'completed' || d.deal_status === 'cancelled') return false;
    return d.follow_up_date <= todayStr;
  }).length;

  const activeDealsCount = deals.filter((d) => d.deal_status === 'active').length;

  const validateDealInput = async (
    input: Partial<DealInput> & { brand_email_changed?: boolean }
  ): Promise<string | null> => {
    if (input.usage_start_date && input.usage_end_date) {
      if (input.usage_end_date < input.usage_start_date) {
        return 'Usage end date cannot be earlier than usage start date.';
      }
    }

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
          workflow_stage: input.workflow_stage,
          closure_outcome: input.closure_outcome,
          reminder_config: input.reminder_config,
          brand_email_changed: Boolean(input.brand_email_changed),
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
      // Offline / network glitch fallback
    }

    return null;
  };

  // Add Deal
  const addDeal = async (input: DealInput) => {
    if (!user) return { data: null, error: 'User is not logged in.' };

    const stage: WorkflowStage =
      input.workflow_stage ||
      (input.payment_status === 'paid'
        ? 'paid'
        : input.payment_status === 'overdue'
        ? 'overdue'
        : 'active');
    const resolvedDealStatus = input.deal_status || mapWorkflowToDbStatus(stage, 'active');
    const normalizedReminder = normalizeReminderConfig(input.reminder_config);
    const initialHistory: DealHistoryEvent[] =
      input.history_log && input.history_log.length > 0
        ? input.history_log
        : [
            createHistoryEvent(
              'created',
              input.renewed_from_deal_id
                ? `Renewal deal created for ${input.brand_name.trim()} (${WORKFLOW_STAGE_LABELS[stage]})`
                : `Deal created for ${input.brand_name.trim()} (${WORKFLOW_STAGE_LABELS[stage]})`
            ),
          ];

    const serializedNotes = serializeDealNotesAndMeta(input.notes || '', {
      workflow_stage: stage,
      reminder_config: normalizedReminder,
      history_log: initialHistory,
      closed_at: input.closed_at || null,
      closure_outcome: input.closure_outcome || null,
      closure_note: input.closure_note || null,
      renewed_from_deal_id: input.renewed_from_deal_id || null,
    });

    const brandEmailAdded = Boolean(
      typeof input.reminder_config?.brandContactEmail === 'string' &&
        input.reminder_config.brandContactEmail.trim()
    );

    const validationError = await validateDealInput({
      ...input,
      deal_status: resolvedDealStatus,
      notes: serializedNotes,
      brand_email_changed: brandEmailAdded,
    });
    if (validationError) {
      return { data: null, error: validationError };
    }

    const basePayload = {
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
      deal_status: resolvedDealStatus,
      notes: serializedNotes,
    };

    const dbPayloadWithReminder = {
      ...basePayload,
      reminder_config: normalizedReminder,
    };

    if (!isSupabaseReady()) {
      const createdRaw: DbDeal = {
        id: 'deal_' + Math.random().toString(36).substring(2, 11),
        ...dbPayloadWithReminder,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const hydrated = hydrateDeal(createdRaw);
      const updated = [hydrated, ...deals];
      setDeals(updated);
      localStorage.setItem(getStorageKey(user.id), JSON.stringify(updated));
      return { data: hydrated, error: null };
    }

    try {
      let { data, error: insertErr } = await supabase
        .from('deals')
        .insert(dbPayloadWithReminder)
        .select()
        .single();

      // Fallback cleanly to DG_META in notes if deals.reminder_config column has not been migrated yet
      if (insertErr && (insertErr.code === 'PGRST204' || insertErr.code === '42703')) {
        const retryRes = await supabase
          .from('deals')
          .insert(basePayload)
          .select()
          .single();
        data = retryRes.data;
        insertErr = retryRes.error;
      }

      if (insertErr) {
        return { data: null, error: insertErr.message };
      }

      const hydrated = hydrateDeal(data as DbDeal);
      setDeals((prev) => [hydrated, ...prev]);
      return { data: hydrated, error: null };
    } catch (err: unknown) {
      return { data: null, error: (err as Error).message || 'Failed to save deal.' };
    }
  };

  // Update Deal with explicit field allowlist + lifecycle metadata sync
  const updateDeal = async (id: string, input: Partial<DealInput>) => {
    if (!user) return { error: 'User is not logged in.' };

    const current = deals.find((d) => d.id === id);
    const existingDisplayNotes = current ? parseDealNotesAndMeta(current.notes).displayNotes : '';
    const nextDisplayNotes =
      input.notes !== undefined ? parseDealNotesAndMeta(input.notes).displayNotes : existingDisplayNotes;

    const prevHistory: DealHistoryEvent[] = current?.history_log ? [...current.history_log] : [];
    const appendedEvents: DealHistoryEvent[] = [];

    if (input.workflow_stage && input.workflow_stage !== current?.workflow_stage) {
      appendedEvents.push(
        createHistoryEvent(
          'stage_changed',
          `Stage moved to ${WORKFLOW_STAGE_LABELS[input.workflow_stage] || input.workflow_stage}`
        )
      );
    }

    if (input.payment_status && input.payment_status !== current?.payment_status) {
      appendedEvents.push(
        createHistoryEvent(
          'payment_updated',
          input.payment_status === 'paid'
            ? 'Payment recorded as received'
            : `Payment status updated to ${input.payment_status}`
        )
      );
    }

    if (input.usage_end_date !== undefined && input.usage_end_date !== current?.usage_end_date) {
      appendedEvents.push(
        createHistoryEvent(
          'usage_updated',
          input.usage_end_date
            ? `Usage rights end date set to ${input.usage_end_date}`
            : 'Usage rights end date cleared'
        )
      );
    }

    const mergedHistory = input.history_log
      ? input.history_log
      : [...appendedEvents, ...prevHistory];

    const nextStage: WorkflowStage | undefined =
      input.workflow_stage ||
      (input.payment_status === 'paid' && current?.workflow_stage !== 'closed' && current?.workflow_stage !== 'renewed'
        ? 'paid'
        : current?.workflow_stage);

    const rawMergedReminder = {
      ...(current?.reminder_config || {}),
      ...(input.reminder_config || {}),
    };
    const nextReminderConfig = normalizeReminderConfig(rawMergedReminder);

    const prevBrandEmail = (current?.reminder_config?.brandContactEmail || '').trim().toLowerCase();
    const nextBrandEmailRaw =
      input.reminder_config?.brandContactEmail !== undefined
        ? String(input.reminder_config.brandContactEmail || '').trim().toLowerCase()
        : prevBrandEmail;
    const brandEmailChanged = nextBrandEmailRaw !== prevBrandEmail;

    const nextClosedAt = input.closed_at !== undefined ? input.closed_at : current?.closed_at || null;
    const nextClosureOutcome =
      input.closure_outcome !== undefined ? input.closure_outcome : current?.closure_outcome || null;
    const nextClosureNote =
      input.closure_note !== undefined ? input.closure_note : current?.closure_note || null;
    const nextRenewedFrom =
      input.renewed_from_deal_id !== undefined
        ? input.renewed_from_deal_id
        : current?.renewed_from_deal_id || null;

    const serializedNotes = serializeDealNotesAndMeta(nextDisplayNotes, {
      workflow_stage: nextStage,
      reminder_config: nextReminderConfig,
      history_log: mergedHistory,
      closed_at: nextClosedAt,
      closure_outcome: nextClosureOutcome,
      closure_note: nextClosureNote,
      renewed_from_deal_id: nextRenewedFrom,
    });

    const resolvedDealStatus: DealStatus | undefined =
      input.deal_status !== undefined
        ? input.deal_status
        : input.workflow_stage
        ? mapWorkflowToDbStatus(input.workflow_stage, current?.deal_status || 'active')
        : undefined;

    const validationError = await validateDealInput({
      brand_name: input.brand_name ?? current?.brand_name ?? 'Brand',
      ...input,
      reminder_config: input.reminder_config ? rawMergedReminder : undefined,
      brand_email_changed: brandEmailChanged,
      deal_status: resolvedDealStatus,
      notes: serializedNotes,
    });
    if (validationError) {
      return { error: validationError };
    }

    const basePatch: Partial<DbDeal> & { updated_at: string } = {
      updated_at: new Date().toISOString(),
      notes: serializedNotes,
    };
    if (input.brand_name !== undefined) basePatch.brand_name = String(input.brand_name).trim();
    if (input.deal_amount !== undefined) basePatch.deal_amount = Number(input.deal_amount);
    if (input.currency !== undefined) basePatch.currency = input.currency;
    if (input.deliverables !== undefined) basePatch.deliverables = input.deliverables;
    if (input.payment_due_date !== undefined) basePatch.payment_due_date = input.payment_due_date;
    if (input.payment_status !== undefined) basePatch.payment_status = input.payment_status;
    if (input.usage_start_date !== undefined) basePatch.usage_start_date = input.usage_start_date;
    if (input.usage_end_date !== undefined) basePatch.usage_end_date = input.usage_end_date;
    if (input.usage_type !== undefined) basePatch.usage_type = input.usage_type;
    if (input.follow_up_date !== undefined) basePatch.follow_up_date = input.follow_up_date;
    if (resolvedDealStatus !== undefined) basePatch.deal_status = resolvedDealStatus;

    const patchWithReminder: Partial<DbDeal> & { updated_at: string } = {
      ...basePatch,
      reminder_config: nextReminderConfig,
    };

    if (!isSupabaseReady()) {
      const updated = deals.map((d) =>
        d.id === id ? hydrateDeal({ ...d, ...patchWithReminder } as DbDeal) : d
      );
      setDeals(updated);
      localStorage.setItem(getStorageKey(user.id), JSON.stringify(updated));
      return { error: null };
    }

    try {
      let { error: updateErr } = await supabase
        .from('deals')
        .update(patchWithReminder)
        .eq('id', id)
        .eq('user_id', user.id);

      if (updateErr && (updateErr.code === 'PGRST204' || updateErr.code === '42703')) {
        const retryRes = await supabase
          .from('deals')
          .update(basePatch)
          .eq('id', id)
          .eq('user_id', user.id);
        updateErr = retryRes.error;
      }

      if (updateErr) {
        return { error: updateErr.message };
      }

      setDeals((prev) =>
        prev.map((d) => (d.id === id ? hydrateDeal({ ...d, ...patchWithReminder } as DbDeal) : d))
      );
      return { error: null };
    } catch (err: unknown) {
      return { error: (err as Error).message || 'Failed to update deal.' };
    }
  };

  // Delete Deal
  const deleteDeal = async (id: string) => {
    if (!user) return { error: 'User is not logged in.' };

    if (!isSupabaseReady()) {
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
    const current = deals.find((d) => d.id === id);
    const nextHistory = [
      createHistoryEvent('follow_up_done', 'Follow-up marked as completed'),
      ...(current?.history_log || []),
    ];
    return updateDeal(id, { follow_up_date: null, history_log: nextHistory });
  };

  // Log that user prepared or copied a reminder draft
  const logReminderPrepared = async (id: string, channelLabel: string = 'Email Draft') => {
    const current = deals.find((d) => d.id === id);
    const nowIso = new Date().toISOString();
    const nextHistory = [
      createHistoryEvent('reminder_prepared', `Prepared ${channelLabel} reminder`),
      ...(current?.history_log || []),
    ];
    return updateDeal(id, {
      reminder_config: {
        ...(current?.reminder_config || {}),
        lastPreparedAt: nowIso,
      },
      history_log: nextHistory,
    });
  };

  // Structured Closure / Archive
  const closeDeal = async (id: string, outcome: DealClosureOutcome, closureNote?: string) => {
    const current = deals.find((d) => d.id === id);
    const nowIso = new Date().toISOString();
    const nextStage: WorkflowStage =
      outcome === 'renewed'
        ? 'renewed'
        : outcome === 'cancelled_no_pay'
        ? 'cancelled'
        : 'closed';
    const nextDbStatus: DealStatus = outcome === 'cancelled_no_pay' ? 'cancelled' : 'completed';

    const outcomeLabels: Record<DealClosureOutcome, string> = {
      paid_closed: 'Closed cleanly after payment',
      renewed: 'Closed and renewed into follow-on deal',
      cancelled_no_pay: 'Marked cancelled / stopped',
      archived: 'Archived record',
    };

    const nextHistory = [
      createHistoryEvent(
        'closed',
        `${outcomeLabels[outcome]}${closureNote ? ` — ${closureNote.slice(0, 80)}` : ''}`
      ),
      ...(current?.history_log || []),
    ];

    return updateDeal(id, {
      workflow_stage: nextStage,
      deal_status: nextDbStatus,
      closed_at: nowIso,
      closure_outcome: outcome,
      closure_note: closureNote || null,
      follow_up_date: null,
      history_log: nextHistory,
    });
  };

  // Create a linked renewal deal and mark parent deal renewed
  const renewDeal = async (
    sourceDeal: DbDeal,
    options: {
      deal_amount: number;
      deliverables?: string;
      usage_start_date?: string | null;
      usage_end_date?: string | null;
      payment_due_date?: string | null;
      usage_type?: UsageType;
    }
  ) => {
    const res = await addDeal({
      brand_name: sourceDeal.brand_name,
      deal_amount: options.deal_amount,
      currency: sourceDeal.currency,
      deliverables: options.deliverables ?? sourceDeal.deliverables ?? 'Usage license extension',
      payment_due_date: options.payment_due_date || null,
      payment_status: 'pending',
      usage_type: options.usage_type || (sourceDeal.usage_type === 'none' ? 'paid_ads' : sourceDeal.usage_type),
      usage_start_date: options.usage_start_date || null,
      usage_end_date: options.usage_end_date || null,
      workflow_stage: 'active',
      reminder_config: sourceDeal.reminder_config,
      renewed_from_deal_id: sourceDeal.id,
      notes: `Renewed from earlier ${sourceDeal.brand_name} collaboration.`,
    });

    if (!res.error) {
      await closeDeal(sourceDeal.id, 'renewed', 'Follow-on renewal deal created');
    }

    return res;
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
        logReminderPrepared,
        closeDeal,
        renewDeal,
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
