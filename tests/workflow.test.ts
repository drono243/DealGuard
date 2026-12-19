import test from 'node:test';
import assert from 'node:assert/strict';

import deleteAccountHandler, { setAccountDeleteDepsForTesting } from '../api/account/delete.js';
import { validateDealData } from '../src/server/handlers/deals/validate.js';
import extractDealHandler from '../src/server/handlers/deals/extract-deal.js';
import {
  activateCardlessTrial,
  cancelSubscription,
  createPaidSubscription,
  getSubscriptionStatus,
  resetLocalSubscriptionStoresForTesting,
  setSubscriptionServiceDepsForTesting,
  SubscriptionServiceError,
  verifySubscriptionAuthorization,
} from '../src/server/subscriptionService.js';
import { RazorpayApiError, sanitizeRazorpayEnv } from '../src/server/razorpayClient.js';
import { normalizeContractAnalysisResponse } from '../src/server/contractAnalyzer.js';
import { normalizeExtractedDeal } from '../src/server/dealExtractor.js';
import {
  classifyGeminiApiError,
  redactGeminiSecrets,
  sanitizeGeminiApiKey,
} from '../src/server/geminiClient.js';
import {
  computeEffectiveDealStage,
  computeSuggestedFollowUpDate,
  exportDealsAsCsv,
  exportDealsAsJson,
  generateFollowUpDraft,
  hydrateDeal,
  parseDealNotesAndMeta,
  serializeDealNotesAndMeta,
  stripDealMeta,
} from '../src/lib/dealLifecycle.js';
import { resetInMemoryRateLimitStoreForTesting, setRateLimitBackendForTesting } from '../src/server/rateLimiter.js';
import type { DbDeal } from '../src/types.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  const res: any = {
    statusCode: 200,
    headers,
    body: undefined,
    setHeader(name: string, val: string) {
      headers[name.toLowerCase()] = String(val);
    },
    getHeader(name: string) {
      return headers[name.toLowerCase()];
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: any) {
      res.body = payload;
      return res;
    },
    end(raw?: string) {
      if (raw && res.body === undefined) {
        try {
          res.body = JSON.parse(raw);
        } catch {
          res.body = raw;
        }
      }
      return res;
    },
  };
  return res;
}

function createMockReq(opts: {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
} = {}): any {
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.headers || {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  return {
    method: opts.method || 'POST',
    url: '/',
    headers: normalizedHeaders,
    body: opts.body,
    ip: '203.0.113.55',
  };
}

test.beforeEach(() => {
  setRateLimitBackendForTesting(null);
  resetInMemoryRateLimitStoreForTesting();
  setSubscriptionServiceDepsForTesting(null);
  resetLocalSubscriptionStoresForTesting();
  setAccountDeleteDepsForTesting(null);
});

// ============================================================================
// 1. Billing Plans, Cardless Trial & Post-Cancellation Retention
// ============================================================================

test('cardless 7-day trial reports TRIALING with null subscriptionId and zero auto-charge plan label', async () => {
  const store = new Map<string, any>();

  const mockDb: any = {
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    return { data: store.get(val) || null, error: null };
                  },
                };
              },
            };
          },
          async upsert(row: any) {
            store.set(row.user_id, { ...(store.get(row.user_id) || {}), ...row });
            return { error: null };
          },
          update(patch: any) {
            return {
              async eq(_col: string, val: string) {
                if (store.has(val)) store.set(val, { ...store.get(val), ...patch });
                return { error: null };
              },
            };
          },
        };
      }
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return { data: { has_used_trial: false }, error: null };
                  },
                };
              },
            };
          },
          update() {
            return {
              async eq() {
                return { error: null };
              },
            };
          },
        };
      }
      if (table === 'trial_claims') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: null,
                      error: { code: 'PGRST205', message: "Could not find the table 'public.trial_claims' in the schema cache" },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    getRazorpayConfig: () => ({
      keyId: 'rzp_test',
      keySecret: 'sec',
      webhookSecret: 'wh',
      monthlyPlanId: 'plan_m',
      yearlyPlanId: 'plan_y',
    }),
  });

  const activated = await activateCardlessTrial('creator-1', 'creator@example.com');
  assert.equal(activated.subscription.status, 'TRIALING');
  assert.equal(activated.subscription.subscriptionId, null);
  assert.equal(activated.subscription.planName, 'DealGuard Pro (7-Day Trial)');

  const status = await getSubscriptionStatus('creator-1');
  assert.equal(status.status, 'TRIALING');
  assert.equal(status.isPremium, true);
  assert.equal(status.subscriptionId, null);
  assert.equal(status.planName, 'DealGuard Pro (7-Day Trial)');
});

test('getSubscriptionStatus resolves Monthly (₹399) vs Yearly (₹3,599) plans and preserves post-cancel access until period end', async () => {
  const futurePeriodEnd = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
  const subRow: any = {
    user_id: 'creator-yearly',
    razorpay_subscription_id: 'sub_yearly_123',
    razorpay_plan_id: 'plan_yearly_id',
    status: 'active',
    trial_start: null,
    trial_end: null,
    current_period_start: new Date().toISOString(),
    current_period_end: futurePeriodEnd,
    cancel_at_period_end: false,
  };

  const mockDb: any = {
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return { data: { ...subRow }, error: null };
                  },
                };
              },
            };
          },
          update(patch: any) {
            return {
              async eq() {
                Object.assign(subRow, patch);
                return { error: null };
              },
            };
          },
        };
      }
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return { data: { has_used_trial: true }, error: null };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  let cancelledAtRzp = false;
  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    getRazorpayConfig: () => ({
      keyId: 'rzp_test',
      keySecret: 'sec',
      webhookSecret: 'wh',
      monthlyPlanId: 'plan_monthly_id',
      yearlyPlanId: 'plan_yearly_id',
    }),
    cancelRazorpaySubscription: async () => {
      cancelledAtRzp = true;
      return { id: 'sub_yearly_123', entity: 'subscription', plan_id: 'plan_yearly_id', status: 'cancelled' };
    },
  });

  const before = await getSubscriptionStatus('creator-yearly');
  assert.equal(before.planName, 'DealGuard Pro (Yearly)');
  assert.equal(before.amount, 3599);

  await cancelSubscription('creator-yearly');
  assert.equal(cancelledAtRzp, true);
  assert.equal(subRow.cancel_at_period_end, true);

  // User retains access until currentPeriodEnd after cancellation
  const after = await getSubscriptionStatus('creator-yearly');
  assert.equal(after.cancelAtPeriodEnd, true);
  assert.equal(after.isPremium, true);
});

// ============================================================================
// 2. Self-Service Permanent Account Deletion API (/api/account/delete)
// ============================================================================

test('POST /api/account/delete enforces method, auth, typed DELETE, cancels Razorpay, and deletes DB + auth user', async () => {
  // 405 on GET
  const getRes = createMockRes();
  await deleteAccountHandler(createMockReq({ method: 'GET' }), getRes);
  assert.equal(getRes.statusCode, 405);

  // 401 unauthenticated
  setAccountDeleteDepsForTesting({
    authenticateRequest: async () => null,
  });
  const unauthRes = createMockRes();
  await deleteAccountHandler(createMockReq({ method: 'POST', body: { confirmation: 'DELETE' } }), unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  // 400 missing confirmation === 'DELETE'
  setAccountDeleteDepsForTesting({
    authenticateRequest: async () => ({ id: 'user-del-1', email: 'del@example.com' } as any),
  });
  const badConfirmRes = createMockRes();
  await deleteAccountHandler(createMockReq({ method: 'POST', body: { confirmation: 'delete' } }), badConfirmRes);
  assert.equal(badConfirmRes.statusCode, 400);

  // Successful end-to-end deletion
  const ops: string[] = [];
  const mockDb: any = {
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: { razorpay_subscription_id: 'sub_active_99', status: 'active' },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          delete() {
            return {
              async eq(_c: string, id: string) {
                ops.push(`delete:subscriptions:${id}`);
                return { error: null };
              },
            };
          },
        };
      }
      return {
        delete() {
          return {
            async eq(_c: string, id: string) {
              ops.push(`delete:${table}:${id}`);
              return { error: null };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async deleteUser(uid: string) {
          ops.push(`delete:auth:${uid}`);
          return { data: {}, error: null };
        },
      },
    },
  };

  setAccountDeleteDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    authenticateRequest: async () => ({ id: 'user-del-1', email: 'del@example.com' } as any),
    getSupabaseAdmin: () => mockDb,
    cancelRazorpaySubscription: async (subId: string) => {
      ops.push(`rzp:cancel:${subId}`);
      return { id: subId, entity: 'subscription', plan_id: 'p', status: 'cancelled' };
    },
  });

  const okRes = createMockRes();
  await deleteAccountHandler(createMockReq({ method: 'POST', body: { confirmation: 'DELETE' } }), okRes);
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.deleted, true);
  assert.equal(okRes.headers['cache-control'], 'private, no-store');
  assert.deepEqual(ops, [
    'rzp:cancel:sub_active_99',
    'delete:deals:user-del-1',
    'delete:subscriptions:user-del-1',
    'delete:profiles:user-del-1',
    'delete:auth:user-del-1',
  ]);
});

test('POST /api/account/delete fails closed (503) if active Razorpay mandate cannot be cancelled', async () => {
  let dbDeleted = false;
  const mockDb: any = {
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: { razorpay_subscription_id: 'sub_live', status: 'active' },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          delete() {
            return {
              async eq() {
                dbDeleted = true;
                return { error: null };
              },
            };
          },
        };
      }
      return {
        delete() {
          return {
            async eq() {
              dbDeleted = true;
              return { error: null };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async deleteUser() {
          dbDeleted = true;
          return { data: {}, error: null };
        },
      },
    },
  };

  setAccountDeleteDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    authenticateRequest: async () => ({ id: 'user-del-2', email: 'del2@example.com' } as any),
    getSupabaseAdmin: () => mockDb,
    cancelRazorpaySubscription: async () => {
      throw new Error('Razorpay network timeout');
    },
  });

  const res = createMockRes();
  await deleteAccountHandler(createMockReq({ method: 'POST', body: { confirmation: 'DELETE' } }), res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, 'PROVIDER_UNAVAILABLE');
  assert.equal(dbDeleted, false);
});

// ============================================================================
// 3. Deal Lifecycle Metadata, Granular Stages, Drafts & Safe Exports
// ============================================================================

test('dealLifecycle metadata serializes inside notes without leaking to display notes and hydrates cleanly', () => {
  const serialized = serializeDealNotesAndMeta('Contact Maya in brand team.', {
    workflow_stage: 'invoice_sent',
    reminder_config: {
      enabled: true,
      timingPreset: '7_days_before',
      deliveryMethod: 'whatsapp_dm_draft',
      frequency: 'weekly',
      mode: 'scheduled_alert',
      lastPreparedAt: '2026-10-01T10:00:00.000Z',
    },
    closure_outcome: null,
  });

  assert.equal(stripDealMeta(serialized), 'Contact Maya in brand team.');

  const rawDeal: DbDeal = {
    id: 'deal_100',
    user_id: 'user_1',
    brand_name: 'GlowBotanics',
    deal_amount: 45000,
    currency: 'INR',
    deliverables: '2 Reels + 3 Stories',
    payment_due_date: '2026-12-01',
    payment_status: 'pending',
    usage_type: 'paid_ads',
    usage_start_date: '2026-10-25',
    usage_end_date: '2026-12-25',
    follow_up_date: '2026-11-24',
    deal_status: 'active',
    notes: serialized,
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
  };

  const hydrated = hydrateDeal(rawDeal, '2026-12-10');
  assert.equal(hydrated.notes, 'Contact Maya in brand team.');
  assert.equal(hydrated.workflow_stage, 'invoice_sent');
  assert.equal(hydrated.payment_status, 'overdue');
  assert.equal(hydrated.reminder_config?.deliveryMethod, 'whatsapp_dm_draft');
  assert.equal(computeEffectiveDealStage(hydrated, '2026-12-10').stage, 'overdue');

  // Reminder date calculation
  assert.equal(computeSuggestedFollowUpDate('2026-12-10', '7_days_before'), '2026-12-03');

  // Draft generation
  const draft = generateFollowUpDraft(hydrated, 'overdue_escalation', 'email');
  assert.match(draft.subject, /GlowBotanics/);
  assert.match(draft.body, /45,000/);

  // Formula-injection-safe CSV export & clean JSON export
  const evilDeal: DbDeal = {
    ...hydrated,
    brand_name: '=CMD("calc")',
    notes: `${serialized}`,
  };
  const csv = exportDealsAsCsv([evilDeal]);
  assert.ok(csv.includes("'=CMD"));
  assert.equal(csv.includes('DG_META'), false);

  const jsonExport = exportDealsAsJson([hydrated]);
  assert.equal(jsonExport.includes('DG_META'), false);
});

// ============================================================================
// 4. Deal Validation, Deal Extraction API & Contract Confidence Normalization
// ============================================================================

test('validateDealData supports granular workflow stages and closure outcomes while rejecting invalid stages', () => {
  const valid = validateDealData({
    brand_name: 'GlowBotanics',
    deal_amount: 45000,
    currency: 'INR',
    workflow_stage: 'invoice_sent',
    closure_outcome: 'paid_closed',
  });
  assert.equal(valid.valid, true);

  const invalid = validateDealData({
    brand_name: 'GlowBotanics',
    workflow_stage: 'not_a_real_stage',
  });
  assert.equal(invalid.valid, false);
});

test('POST /api/deals/extract-deal rejects unauthenticated requests cleanly (401)', async () => {
  const res = createMockRes();
  await extractDealHandler(
    createMockReq({
      method: 'POST',
      headers: { authorization: 'Bearer invalid-token' },
      body: { text: 'GlowBotanics deal for INR 45,000 Net 45.' },
    }),
    res
  );
  assert.equal(res.statusCode, 401);
});

test('normalizeContractAnalysisResponse guarantees overallConfidence, section confidence, and non-legal limitationsNotice', () => {
  const normalized = normalizeContractAnalysisResponse({
    snapshot: { brandName: 'GlowBotanics', paymentAmount: '₹45,000' },
    payment: { totalAmount: '₹45,000', currency: 'INR', timing: 'Net 45', indicator: 'clear', clauseExcerpt: 'Net 45 days upon GST invoice' },
  });

  assert.ok(['high', 'medium', 'low'].includes(normalized.overallConfidence));
  assert.equal(normalized.payment.confidence, 'high');
  assert.match(normalized.limitationsNotice, /not legal advice/i);
  assert.equal((normalized as any).healthScore, undefined);
});

test('normalizeExtractedDeal safely clamps extracted contract fields', () => {
  const normalized = normalizeExtractedDeal({
    brand_name: 'GlowBotanics',
    deal_amount: '45000',
    currency: 'usd',
    payment_due_date: '2026-12-01',
    usage_type: 'paid_ads',
    confidence: 'high',
  });

  assert.equal(normalized.brand_name, 'GlowBotanics');
  assert.equal(normalized.deal_amount, 45000);
  assert.equal(normalized.currency, 'USD');
  assert.equal(normalized.usage_type, 'paid_ads');
  assert.equal(normalized.confidence, 'high');
});

test('activateCardlessTrial & getSubscriptionStatus succeed even if profiles.has_used_trial column is missing, while tracking repeat trials via subscriptions and app_metadata', async () => {
  const subs = new Map<string, any>();
  const appMetaByUser = new Map<string, Record<string, any>>();

  const mockDb: any = {
    auth: {
      admin: {
        async getUserById(uid: string) {
          return { data: { user: { id: uid, app_metadata: appMetaByUser.get(uid) || {} } }, error: null };
        },
        async updateUserById(uid: string, attrs: any) {
          appMetaByUser.set(uid, attrs.app_metadata || {});
          return { data: { user: { id: uid } }, error: null };
        },
      },
    },
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    return { data: subs.get(val) || null, error: null };
                  },
                };
              },
            };
          },
          async upsert(row: any) {
            subs.set(row.user_id, { ...(subs.get(row.user_id) || {}), ...row });
            return { error: null };
          },
        };
      }
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: null,
                      error: {
                        code: '42703',
                        message: 'column profiles.has_used_trial does not exist',
                      },
                    };
                  },
                };
              },
            };
          },
          update() {
            return {
              async eq() {
                return {
                  error: {
                    code: 'PGRST204',
                    message: "Could not find the 'has_used_trial' column of 'profiles' in the schema cache",
                  },
                };
              },
            };
          },
        };
      }
      if (table === 'trial_claims') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: null,
                      error: { code: 'PGRST205', message: "Could not find the table 'public.trial_claims' in the schema cache" },
                    };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    getRazorpayConfig: () => ({
      keyId: 'rzp_test',
      keySecret: 'sec',
      webhookSecret: 'wh',
      monthlyPlanId: 'plan_m',
      yearlyPlanId: 'plan_y',
    }),
  });

  const activated = await activateCardlessTrial('creator-no-col', 'creator@example.com');
  assert.equal(activated.success, true);
  assert.equal(activated.subscription.status, 'TRIALING');
  assert.equal(appMetaByUser.get('creator-no-col')?.has_used_trial, true);

  const status = await getSubscriptionStatus('creator-no-col');
  assert.equal(status.status, 'TRIALING');
  assert.equal(status.isPremium, true);

  // Even if subscriptions row were removed, app_metadata.has_used_trial still blocks repeat free trial
  subs.delete('creator-no-col');
  await assert.rejects(
    () => activateCardlessTrial('creator-no-col', 'creator@example.com'),
    (err: any) => err instanceof SubscriptionServiceError && err.code === 'TRIAL_ALREADY_USED'
  );
});

test('activateCardlessTrial reports SCHEMA_MISSING when subscriptions table does not exist and DATABASE_PERMISSION_ERROR on RLS 42501', async () => {
  const makeErrorDb = (errObj: any): any => ({
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: null, error: errObj };
                },
              };
            },
          };
        },
      };
    },
  });

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () =>
      makeErrorDb({
        code: 'PGRST205',
        message: "Could not find the table 'public.subscriptions' in the schema cache",
      }),
  });

  await assert.rejects(
    () => activateCardlessTrial('creator-1', 'creator@example.com'),
    (err: any) => err instanceof SubscriptionServiceError && err.status === 503 && err.code === 'SCHEMA_MISSING'
  );

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () =>
      makeErrorDb({
        code: '42501',
        message: 'permission denied for table subscriptions',
      }),
  });

  await assert.rejects(
    () => activateCardlessTrial('creator-1', 'creator@example.com'),
    (err: any) =>
      err instanceof SubscriptionServiceError && err.status === 503 && err.code === 'DATABASE_PERMISSION_ERROR'
  );
});

test('cardless 7-day trial activates, reads status, cancels, and blocks repeat trials via auth.admin app_metadata when subscriptions table is missing', async () => {
  const appMetaByUser = new Map<string, Record<string, any>>();

  const mockAdminDb: any = {
    auth: {
      admin: {
        async getUserById(uid: string) {
          return { data: { user: { id: uid, app_metadata: appMetaByUser.get(uid) || {} } }, error: null };
        },
        async updateUserById(uid: string, attrs: any) {
          appMetaByUser.set(uid, attrs.app_metadata || {});
          return { data: { user: { id: uid } }, error: null };
        },
      },
    },
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  if (table === 'profiles') {
                    return {
                      data: null,
                      error: { code: 'PGRST205', message: "Could not find the table 'public.profiles' in the schema cache" },
                    };
                  }
                  return {
                    data: null,
                    error: { code: 'PGRST205', message: "Could not find the table 'public.subscriptions' in the schema cache" },
                  };
                },
              };
            },
          };
        },
        update() {
          return {
            async eq() {
              return { error: { code: 'PGRST205', message: "Could not find the table 'public.profiles' in the schema cache" } };
            },
          };
        },
      };
    },
  };

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockAdminDb,
  });

  const activated = await activateCardlessTrial('creator-meta-only', 'creator@example.com');
  assert.equal(activated.success, true);
  assert.equal(activated.subscription.status, 'TRIALING');
  assert.equal(activated.subscription.isPremium, true);
  assert.equal(activated.subscription.planName, 'DealGuard Pro (7-Day Trial)');

  // Idempotent repeat click while active returns alreadyActive
  const secondClick = await activateCardlessTrial('creator-meta-only', 'creator@example.com');
  assert.equal(secondClick.alreadyActive, true);
  assert.equal(secondClick.subscription.status, 'TRIALING');

  const status = await getSubscriptionStatus('creator-meta-only');
  assert.equal(status.status, 'TRIALING');
  assert.equal(status.isPremium, true);

  const cancelled = await cancelSubscription('creator-meta-only');
  assert.equal(cancelled.cancelAtPeriodEnd, true);
  assert.equal(cancelled.subscription.isPremium, true);

  // Expired trial in app_metadata blocks starting a second trial
  appMetaByUser.set('creator-meta-only', {
    has_used_trial: true,
    cardless_trial: {
      status: 'trialing',
      trial_start: new Date(Date.now() - 10 * 86400_000).toISOString(),
      trial_end: new Date(Date.now() - 3 * 86400_000).toISOString(),
      cancel_at_period_end: false,
    },
  });

  await assert.rejects(
    () => activateCardlessTrial('creator-meta-only', 'creator@example.com'),
    (err: any) => err instanceof SubscriptionServiceError && err.code === 'TRIAL_ALREADY_USED'
  );
});

test('sanitizeGeminiApiKey strips accidental quotes, prefixes, and newlines and classifyGeminiApiError distinguishes referer/quota/auth errors safely', () => {
  assert.equal(
    sanitizeGeminiApiKey('  GEMINI_API_KEY="AIzaSyDummyKeyValue1234567890"\n'),
    'AIzaSyDummyKeyValue1234567890'
  );
  assert.equal(sanitizeGeminiApiKey("'AIzaSySingleQuoted1234567890'"), 'AIzaSySingleQuoted1234567890');

  const redacted = redactGeminiSecrets('Failed using key AIzaSySecretKey1234567890ABCDEF');
  assert.equal(redacted.includes('AIzaSySecretKey'), false);
  const redactedAq = redactGeminiSecrets('Failed using key AQ.DummyKeyValue1234567890ABCDEF');
  assert.equal(redactedAq.includes('AQ.DummyKeyValue'), false);

  const refererErr = classifyGeminiApiError({
    status: 403,
    message: 'Requests from referer <empty> are blocked.',
  });
  assert.equal(refererErr.isTerminalAuthOrConfigError, true);
  assert.equal(refererErr.code, 'CONFIG_ERROR');
  assert.match(refererErr.userMessage, /referer|referrer/i);

  const quotaErr = classifyGeminiApiError({
    status: 429,
    message: 'RESOURCE_EXHAUSTED: Quota exceeded',
  });
  assert.equal(quotaErr.isRateLimited, true);
  assert.equal(quotaErr.isTerminalAuthOrConfigError, false);
  assert.equal(quotaErr.status, 429);

  const modelNotFoundErr = classifyGeminiApiError({
    status: 404,
    message: 'models/old-model is not found for API version v1beta',
  });
  assert.equal(modelNotFoundErr.isModelNotFound, true);
  assert.equal(modelNotFoundErr.isTerminalAuthOrConfigError, false);
});

test('sanitizeRazorpayEnv strips quotes/prefixes/newlines and rejects placeholders; paid subscription works via app_metadata fallback without clobbering active trial', async () => {
  assert.equal(
    sanitizeRazorpayEnv('  RAZORPAY_KEY_ID="rzp_test_live12345"\n', ['RAZORPAY_KEY_ID']),
    'rzp_test_live12345'
  );
  assert.equal(sanitizeRazorpayEnv('"rzp_test_yourKeyIdHere"', ['RAZORPAY_KEY_ID']), '');

  const appMetaByUser = new Map<string, Record<string, any>>();
  let cancelledSubId = '';

  const mockAdminDb: any = {
    auth: {
      admin: {
        async getUserById(uid: string) {
          return { data: { user: { id: uid, app_metadata: appMetaByUser.get(uid) || {} } }, error: null };
        },
        async updateUserById(uid: string, attrs: any) {
          appMetaByUser.set(uid, attrs.app_metadata || {});
          return { data: { user: { id: uid } }, error: null };
        },
      },
    },
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return {
                    data: null,
                    error: {
                      code: 'PGRST205',
                      message: `Could not find the table 'public.${table}' in the schema cache`,
                    },
                  };
                },
              };
            },
          };
        },
        update() {
          return {
            async eq() {
              return {
                error: {
                  code: 'PGRST205',
                  message: `Could not find the table 'public.${table}' in the schema cache`,
                },
              };
            },
          };
        },
      };
    },
  };

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockAdminDb,
    getRazorpayConfig: () => ({
      keyId: 'rzp_test_abc',
      keySecret: 'sec_abc',
      webhookSecret: 'whsec_abc',
      monthlyPlanId: 'plan_monthly_real',
      yearlyPlanId: 'plan_yearly_real',
    }),
    getPlanDetailsForCycle: (cycle) =>
      cycle === 'yearly'
        ? {
            planId: 'plan_yearly_real',
            amount: 359900,
            currency: 'INR',
            interval: 'yearly',
            planName: 'DealGuard Pro (Yearly)',
            totalCount: 5,
          }
        : {
            planId: 'plan_monthly_real',
            amount: 39900,
            currency: 'INR',
            interval: 'monthly',
            planName: 'DealGuard Pro (Monthly)',
            totalCount: 60,
          },
    createRazorpaySubscription: async () => ({
      id: 'sub_meta_paid_1',
      entity: 'subscription',
      plan_id: 'plan_yearly_real',
      status: 'created',
      notes: { user_id: 'creator-meta-paid' },
    }),
    getRazorpaySubscription: async (subId: string) => ({
      id: subId,
      entity: 'subscription',
      plan_id: 'plan_yearly_real',
      status: appMetaByUser.get('creator-meta-paid')?.paid_subscription ? 'active' : 'active',
      current_end: Math.floor(Date.now() / 1000) + 365 * 86400,
      notes: { user_id: 'creator-meta-paid' },
    }),
    verifySubscriptionPaymentSignature: () => true,
    cancelRazorpaySubscription: async (subId: string) => {
      cancelledSubId = subId;
      return { id: subId, entity: 'subscription', plan_id: 'plan_yearly_real', status: 'cancelled' };
    },
  });

  // 1. User starts cardless trial while public.subscriptions table is missing
  await activateCardlessTrial('creator-meta-paid', 'creator@example.com');

  // 2. User opens Upgrade modal -> creates pending Razorpay subscription, trial remains TRIALING if they haven't paid yet
  const created = await createPaidSubscription('creator-meta-paid', 'creator@example.com', 'yearly');
  assert.equal(created.subscriptionId, 'sub_meta_paid_1');
  assert.equal(created.keyId, 'rzp_test_abc');

  const statusBeforePay = await getSubscriptionStatus('creator-meta-paid');
  assert.equal(statusBeforePay.status, 'TRIALING');
  assert.equal(statusBeforePay.isPremium, true);

  // 3. Payment completes and is verified -> transitions cleanly to ACTIVE Yearly plan
  const verified = await verifySubscriptionAuthorization({
    userId: 'creator-meta-paid',
    paymentId: 'pay_meta_123456',
    subscriptionId: 'sub_meta_paid_1',
    signature: 'a'.repeat(64),
  });
  assert.equal(verified.status, 'ACTIVE');
  assert.equal(verified.planName, 'DealGuard Pro (Yearly)');
  assert.equal(verified.amount, 3599);

  const statusAfterPay = await getSubscriptionStatus('creator-meta-paid');
  assert.equal(statusAfterPay.status, 'ACTIVE');
  assert.equal(statusAfterPay.isPremium, true);
  assert.equal(statusAfterPay.subscriptionId, 'sub_meta_paid_1');

  // 4. Cancelling paid subscription calls Razorpay API and keeps access until period end
  const cancelled = await cancelSubscription('creator-meta-paid');
  assert.equal(cancelledSubId, 'sub_meta_paid_1');
  assert.equal(cancelled.cancelAtPeriodEnd, true);
  assert.equal(cancelled.subscription.isPremium, true);

  // 5. RazorpayApiError propagates clearly through createPaidSubscription
  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockAdminDb,
    getPlanDetailsForCycle: () => {
      throw new RazorpayApiError(
        503,
        'RAZORPAY_PLAN_MISSING',
        'Razorpay Monthly Plan ID is missing. Please set RAZORPAY_MONTHLY_PLAN_ID or RAZORPAY_PLAN_ID in server environment variables.'
      );
    },
  });

  await assert.rejects(
    () => createPaidSubscription('creator-meta-paid', 'creator@example.com', 'monthly'),
    (err: any) => err instanceof SubscriptionServiceError && err.code === 'RAZORPAY_PLAN_MISSING'
  );
});



