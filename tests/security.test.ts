import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

import fs from 'node:fs';
import path from 'node:path';

import statusHandler from '../src/server/handlers/subscription/status.js';
import validateHandler from '../src/server/handlers/deals/validate.js';
import contentHandler from '../api/content.js';
import analyzeTermsHandler from '../src/server/handlers/deals/analyze-terms.js';
import extractPdfHandler from '../api/deals/extract-pdf.js';
import healthHandler from '../api/health.js';
import signupHandler from '../src/server/handlers/auth/signup.js';
import loginHandler from '../src/server/handlers/auth/login.js';
import webhookHandler from '../api/webhooks/razorpay.js';
import authDispatcher from '../api/auth/[action].js';
import subscriptionDispatcher from '../api/subscription/[action].js';
import dealsDispatcher from '../api/deals/[action].js';

import {
  configureRuntimeSupabase,
  getSupabaseAnonKey,
  getSupabaseUrl,
  isSupabaseReady,
  sanitizeSupabaseUrl as clientSanitizeSupabaseUrl,
} from '../src/lib/supabase.js';
import {
  createTimeoutFetch,
  normalizeProxyPath,
  resolveInitialSessionWithTimeout,
} from '../src/lib/authHelpers.js';
import {
  assertServerSupabaseConfigured,
  getServerSupabaseConfig,
  getSupabaseAdmin,
  sanitizeSupabaseUrl as serverSanitizeSupabaseUrl,
} from '../src/server/supabaseAdmin.js';
import { safeFetchUrl, validateAndResolveSafeUrl } from '../src/server/ssrfGuard.js';
import {
  createPaidSubscription,
  verifySubscriptionAuthorization,
  processRazorpayWebhook,
  setSubscriptionServiceDepsForTesting,
  resetLocalSubscriptionStoresForTesting,
  SubscriptionServiceError,
} from '../src/server/subscriptionService.js';
import {
  setRateLimitBackendForTesting,
  resetInMemoryRateLimitStoreForTesting,
} from '../src/server/rateLimiter.js';

interface MockResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: any;
  setHeader: (name: string, val: string) => void;
  getHeader: (name: string) => string | undefined;
  status: (code: number) => MockResponse;
  json: (payload: any) => MockResponse;
  end: (raw?: string) => MockResponse;
}

function createMockRes(): MockResponse {
  const headers: Record<string, string> = {};
  const res: MockResponse = {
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
  url?: string;
  headers?: Record<string, string>;
  body?: any;
  rawStream?: Buffer | string;
  ip?: string;
} = {}): any {
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.headers || {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  if (opts.rawStream !== undefined) {
    const buf = Buffer.isBuffer(opts.rawStream) ? opts.rawStream : Buffer.from(opts.rawStream, 'utf8');
    const stream = Readable.from([buf]) as any;
    stream.method = opts.method || 'POST';
    stream.url = opts.url || '/';
    stream.headers = normalizedHeaders;
    stream.ip = opts.ip || '203.0.113.10';
    return stream;
  }
  return {
    method: opts.method || 'GET',
    url: opts.url || '/',
    headers: normalizedHeaders,
    body: opts.body,
    ip: opts.ip || '203.0.113.10',
  };
}

function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  return async () => {
    const prev: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(overrides)) {
      prev[k] = process.env[k];
      if (v === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = v;
      }
    }
    try {
      await fn();
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) {
          delete process.env[k];
        } else {
          process.env[k] = v;
        }
      }
    }
  };
}

test.beforeEach(() => {
  setRateLimitBackendForTesting(null);
  resetInMemoryRateLimitStoreForTesting();
  setSubscriptionServiceDepsForTesting(null);
  resetLocalSubscriptionStoresForTesting();
});

// ============================================================================
// 1. Production Demo Authentication Rejection & Fail-Closed Supabase Checks
// ============================================================================

test(
  'production rejects fabricated demo-token-* across all protected API routes with 401',
  withEnv(
    {
      NODE_ENV: 'production',
      VERCEL_ENV: 'production',
      SUPABASE_URL: undefined,
      VITE_SUPABASE_URL: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      SUPABASE_ANON_KEY: undefined,
    },
    async () => {
      const authHeaders = { authorization: 'Bearer demo-token-attacker123' };

      const statusRes = createMockRes();
      await statusHandler(createMockReq({ method: 'GET', headers: authHeaders }), statusRes);
      assert.equal(statusRes.statusCode, 401);
      assert.equal(statusRes.headers['cache-control'], 'private, no-store');

      const validateRes = createMockRes();
      await validateHandler(
        createMockReq({ method: 'POST', headers: authHeaders, body: { brand_name: 'Acme' } }),
        validateRes
      );
      assert.equal(validateRes.statusCode, 401);

      const contentRes = createMockRes();
      await contentHandler(
        createMockReq({ method: 'POST', headers: authHeaders, body: { mode: 'ideas', niche: 'tech' } }),
        contentRes
      );
      assert.equal(contentRes.statusCode, 401);

      const termsRes = createMockRes();
      await analyzeTermsHandler(
        createMockReq({ method: 'POST', headers: authHeaders, body: { text: 'Sample agreement terms here.' } }),
        termsRes
      );
      assert.equal(termsRes.statusCode, 401);

      const pdfRes = createMockRes();
      await extractPdfHandler(
        createMockReq({ method: 'POST', headers: authHeaders, body: { fileData: 'JVBERi0xLjQ=' } }),
        pdfRes
      );
      assert.equal(pdfRes.statusCode, 401);
    }
  )
);

test(
  'server Supabase config never reads VITE_SUPABASE_SERVICE_ROLE_KEY and fails closed in production',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      VITE_SUPABASE_SERVICE_ROLE_KEY: 'should-never-be-used',
      SUPABASE_ANON_KEY: 'anon-only-key',
    },
    () => {
      const cfg = getServerSupabaseConfig();
      assert.equal(cfg.serviceRoleKey, '');
      assert.equal(cfg.configured, false);
      assert.throws(() => assertServerSupabaseConfigured(), /missing/i);
      assert.throws(() => getSupabaseAdmin(), /missing in production/i);
    }
  )
);

test(
  '/api/health?check=auth returns 503 NOT_CONFIGURED when service-role key is missing and never leaks hostnames',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://secret-internal-ref.supabase.co',
      VITE_SUPABASE_URL: 'https://secret-internal-ref.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    },
    async () => {
      const res = createMockRes();
      await healthHandler(createMockReq({ method: 'GET', url: '/api/health?check=auth' }), res);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.ok, false);
      assert.equal(res.body.code, 'NOT_CONFIGURED');
      assert.equal('host' in res.body, false);
      assert.equal(JSON.stringify(res.body).includes('secret-internal-ref'), false);
    }
  )
);

// ============================================================================
// 2. SSRF Protection: Private IPv4/IPv6, DNS Pinning, Redirects, & Rebinding
// ============================================================================

test('ssrfGuard rejects private IPv4 and IPv6 literals including metadata and mapped addresses', async () => {
  const blockedUrls = [
    'http://127.0.0.1/admin',
    'http://10.0.0.5/internal',
    'http://169.254.169.254/latest/meta-data/',
    'http://172.16.0.1/',
    'http://192.168.1.10/',
    'http://[::1]/',
    'http://[fe80::1]/',
    'http://[fc00::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:169.254.169.254]/latest/meta-data/',
    'http://metadata.google.internal/computeMetadata/v1/',
  ];

  let requestCalled = 0;
  for (const target of blockedUrls) {
    await assert.rejects(
      () =>
        safeFetchUrl(target, {
          requestFn: async () => {
            requestCalled++;
            throw new Error('Must not reach requestFn');
          },
        }),
      /forbidden|restricted/i,
      `Expected ${target} to be rejected`
    );
  }
  assert.equal(requestCalled, 0);
});

test('ssrfGuard rejects DNS names resolving to private IPs without initiating HTTP connections', async () => {
  let requestCalled = 0;
  await assert.rejects(
    () =>
      safeFetchUrl('https://evil-internal.example.com/payload', {
        lookupFn: async () => [{ address: '127.0.0.1', family: 4 }],
        requestFn: async () => {
          requestCalled++;
          throw new Error('Must not reach HTTP');
        },
      }),
    /restricted internal address/i
  );

  // Also reject if any record in a multi-record DNS answer is private (IPv6 ULA)
  await assert.rejects(
    () =>
      validateAndResolveSafeUrl('https://dual-stack.example.com/', {
        lookupFn: async () => [
          { address: '93.184.216.34', family: 4 },
          { address: 'fd00::1', family: 6 },
        ],
      }),
    /restricted internal address/i
  );

  assert.equal(requestCalled, 0);
});

test('ssrfGuard pins validated IP per hop, preserves Host & servername, and blocks DNS rebinding', async () => {
  let dnsCalls = 0;
  const connectedTargets: Array<{ hostname: string; resolvedIp: string; hostHeader: string; servername?: string }> = [];

  const result = await safeFetchUrl('https://creator-brand.example.com/brief', {
    // Simulated DNS rebinding attacker: returns public IP first, then private IP if queried a second time
    lookupFn: async () => {
      dnsCalls++;
      if (dnsCalls === 1) {
        return [{ address: '93.184.216.34', family: 4 }];
      }
      return [{ address: '127.0.0.1', family: 4 }];
    },
    requestFn: async (args) => {
      connectedTargets.push({
        hostname: args.hostname,
        resolvedIp: args.resolvedIp,
        hostHeader: args.headers.Host,
        servername: args.servername,
      });
      return {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'text/plain' },
        body: Buffer.from('Verified public response body'),
      };
    },
  });

  assert.equal(dnsCalls, 1, 'DNS lookup must run only once per hop (no TOCTOU re-resolution)');
  assert.equal(connectedTargets.length, 1);
  assert.equal(connectedTargets[0].resolvedIp, '93.184.216.34');
  assert.equal(connectedTargets[0].hostname, 'creator-brand.example.com');
  assert.equal(connectedTargets[0].hostHeader, 'creator-brand.example.com');
  assert.equal(connectedTargets[0].servername, 'creator-brand.example.com');
  assert.equal(result.text, 'Verified public response body');
});

test('ssrfGuard blocks HTTP redirects to private IP literals or domains resolving to internal IPs', async () => {
  const hops: string[] = [];

  // Case A: redirect directly to metadata IP
  await assert.rejects(
    () =>
      safeFetchUrl('https://public-redirector.example.com/start', {
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        requestFn: async (args) => {
          hops.push(args.url.toString());
          return {
            status: 302,
            statusText: 'Found',
            headers: { location: 'http://169.254.169.254/latest/meta-data/' },
            body: Buffer.alloc(0),
          };
        },
      }),
    /private, loopback, or cloud-metadata/i
  );
  assert.equal(hops.length, 1);

  // Case B: redirect to domain resolving to internal IPv6 loopback
  await assert.rejects(
    () =>
      safeFetchUrl('https://public-redirector.example.com/start', {
        lookupFn: async (host) => {
          if (host === 'public-redirector.example.com') {
            return [{ address: '93.184.216.34', family: 4 }];
          }
          return [{ address: '::1', family: 6 }];
        },
        requestFn: async (args) => {
          hops.push(args.url.toString());
          return {
            status: 301,
            statusText: 'Moved',
            headers: { location: 'https://internal-target.example.com/secret' },
            body: Buffer.alloc(0),
          };
        },
      }),
    /restricted internal address/i
  );
  assert.equal(hops.length, 2, 'Second hop must be blocked at DNS check before connecting');
});

// ============================================================================
// 3. Payment Verification Fail-Closed, Idempotency & Webhook Concurrency
// ============================================================================

function createMockSupabaseForSubs(initialState: {
  subscriptions?: Array<Record<string, any>>;
  webhookEvents?: Array<Record<string, any>>;
} = {}) {
  const subscriptions = new Map<string, Record<string, any>>();
  for (const row of initialState.subscriptions || []) {
    subscriptions.set(row.user_id, { ...row });
  }
  const webhookEvents = new Map<string, Record<string, any>>();
  for (const evt of initialState.webhookEvents || []) {
    webhookEvents.set(evt.event_id, { ...evt });
  }
  let subscriptionWrites = 0;

  const client: any = {
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            const filters: Record<string, any> = {};
            const chain: any = {
              eq(col: string, val: any) {
                filters[col] = val;
                return chain;
              },
              async maybeSingle() {
                for (const row of subscriptions.values()) {
                  const match = Object.entries(filters).every(([k, v]) => row[k] === v);
                  if (match) return { data: { ...row }, error: null };
                }
                return { data: null, error: null };
              },
            };
            return chain;
          },
          async upsert(row: Record<string, any>) {
            subscriptionWrites++;
            subscriptions.set(row.user_id, { ...(subscriptions.get(row.user_id) || {}), ...row });
            return { error: null };
          },
          update(patch: Record<string, any>) {
            return {
              async eq(col: string, val: any) {
                subscriptionWrites++;
                for (const [k, row] of subscriptions.entries()) {
                  if (row[col] === val) {
                    subscriptions.set(k, { ...row, ...patch });
                  }
                }
                return { error: null };
              },
            };
          },
        };
      }

      if (table === 'subscription_webhook_events') {
        return {
          async insert(row: Record<string, any>) {
            if (webhookEvents.has(row.event_id)) {
              return { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
            }
            webhookEvents.set(row.event_id, { ...row });
            return { error: null };
          },
          delete() {
            return {
              async eq(col: string, val: any) {
                if (col === 'event_id') {
                  webhookEvents.delete(val);
                }
                return { error: null };
              },
            };
          },
        };
      }

      if (table === 'profiles') {
        return {
          update() {
            return {
              async eq() {
                return { error: null };
              },
            };
          },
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
        };
      }

      throw new Error(`Unexpected mock table: ${table}`);
    },
    getCounts: () => ({ subscriptionWrites, webhookCount: webhookEvents.size }),
    getSub: (uid: string) => subscriptions.get(uid),
  };

  return client;
}

test('verifySubscriptionAuthorization rejects ownership mismatch (403) and grants no entitlement', async () => {
  const mockDb = createMockSupabaseForSubs({
    subscriptions: [
      {
        user_id: 'user-victim',
        razorpay_subscription_id: 'sub_victim_123',
        razorpay_plan_id: 'plan_monthly_1',
        status: 'created',
      },
    ],
  });

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    verifySubscriptionPaymentSignature: () => true,
    getRazorpaySubscription: async () => ({
      id: 'sub_victim_123',
      entity: 'subscription',
      plan_id: 'plan_monthly_1',
      status: 'active',
      notes: { user_id: 'user-victim' },
    }),
  });

  await assert.rejects(
    () =>
      verifySubscriptionAuthorization({
        userId: 'user-attacker',
        paymentId: 'pay_12345678',
        subscriptionId: 'sub_victim_123',
        signature: 'a'.repeat(64),
      }),
    (err: any) => err instanceof SubscriptionServiceError && err.status === 403 && err.code === 'OWNERSHIP_MISMATCH'
  );

  assert.equal(mockDb.getCounts().subscriptionWrites, 0);
  assert.equal(mockDb.getSub('user-attacker'), undefined);
});

test('verifySubscriptionAuthorization fails closed (503) during Razorpay outage and persists nothing', async () => {
  const mockDb = createMockSupabaseForSubs();

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    verifySubscriptionPaymentSignature: () => true,
    getRazorpaySubscription: async () => {
      throw new Error('Razorpay API connection timeout');
    },
  });

  await assert.rejects(
    () =>
      verifySubscriptionAuthorization({
        userId: 'user-1',
        paymentId: 'pay_12345678',
        subscriptionId: 'sub_12345678',
        signature: 'b'.repeat(64),
      }),
    (err: any) => err instanceof SubscriptionServiceError && err.status === 503 && err.code === 'PROVIDER_UNAVAILABLE'
  );

  assert.equal(mockDb.getCounts().subscriptionWrites, 0);
  assert.equal(mockDb.getSub('user-1'), undefined);
});

test('createPaidSubscription is idempotent across concurrent & repeated requests', async () => {
  const mockDb = createMockSupabaseForSubs();
  let rzpCreateCalls = 0;

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    getRazorpayConfig: () => ({
      keyId: 'rzp_test_123',
      keySecret: 'sec_123',
      webhookSecret: 'whsec_123',
      monthlyPlanId: 'plan_monthly_1',
      yearlyPlanId: 'plan_yearly_1',
    }),
    getPlanDetailsForCycle: () => ({
      planId: 'plan_monthly_1',
      amount: 399,
      currency: 'INR',
      interval: 'monthly',
      planName: 'DealGuard Pro',
      totalCount: 60,
    }),
    createRazorpaySubscription: async () => {
      rzpCreateCalls++;
      await new Promise((r) => setTimeout(r, 15));
      return {
        id: 'sub_created_once',
        entity: 'subscription',
        plan_id: 'plan_monthly_1',
        status: 'created',
        notes: { user_id: 'user-1' },
      };
    },
    getRazorpaySubscription: async (id: string) => ({
      id,
      entity: 'subscription',
      plan_id: 'plan_monthly_1',
      status: 'created',
      notes: { user_id: 'user-1' },
    }),
  });

  // Concurrent calls share the same in-flight lock
  const [first, second] = await Promise.all([
    createPaidSubscription('user-1', 'user1@example.com', 'monthly'),
    createPaidSubscription('user-1', 'user1@example.com', 'monthly'),
  ]);
  assert.equal(first.subscriptionId, 'sub_created_once');
  assert.equal(second.subscriptionId, 'sub_created_once');
  assert.equal(rzpCreateCalls, 1);

  // Subsequent repeated call reuses the existing created subscription from DB
  const third = await createPaidSubscription('user-1', 'user1@example.com', 'monthly');
  assert.equal(third.subscriptionId, 'sub_created_once');
  assert.equal((third as any).reused, true);
  assert.equal(rzpCreateCalls, 1);
});

test('processRazorpayWebhook deduplicates strictly by signed body & handles concurrent replays safely', async () => {
  const mockDb = createMockSupabaseForSubs({
    subscriptions: [
      {
        user_id: 'user-1',
        razorpay_subscription_id: 'sub_live_1',
        razorpay_plan_id: 'plan_monthly_1',
        status: 'created',
        cancel_at_period_end: false,
      },
    ],
  });

  const webhookSecret = 'whsec_test_secret';
  const payload = {
    event: 'subscription.activated',
    payload: {
      subscription: {
        entity: {
          id: 'sub_live_1',
          current_start: Math.floor(Date.now() / 1000),
          current_end: Math.floor(Date.now() / 1000) + 86400 * 30,
        },
      },
    },
  };
  const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
  const signature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => mockDb,
    verifyWebhookSignature: (raw, sig) => {
      const expected = crypto.createHmac('sha256', webhookSecret).update(raw).digest('hex');
      return sig === expected;
    },
  });

  // Concurrent identical deliveries: only one applies state update, one returns duplicate: true
  const [r1, r2] = await Promise.all([
    processRazorpayWebhook({ rawBody, signature, payload }),
    processRazorpayWebhook({ rawBody, signature, payload }),
  ]);

  const dupFlags = [Boolean((r1 as any).duplicate), Boolean((r2 as any).duplicate)].sort();
  assert.deepEqual(dupFlags, [false, true]);
  assert.equal(mockDb.getCounts().webhookCount, 1);
  assert.equal(mockDb.getCounts().subscriptionWrites, 1);
  assert.equal(mockDb.getSub('user-1')?.status, 'active');

  // HTTP webhook handler ignoring forged/different unsigned x-razorpay-event-id header on replay
  const replayRes = createMockRes();
  await webhookHandler(
    createMockReq({
      method: 'POST',
      headers: {
        'x-razorpay-signature': signature,
        'x-razorpay-event-id': 'spoofed-different-unsigned-header-id',
      },
      rawStream: rawBody,
    }),
    replayRes
  );
  assert.equal(replayRes.statusCode, 200);
  assert.equal(replayRes.body.duplicate, true);
  assert.equal(mockDb.getCounts().subscriptionWrites, 1);
});

// ============================================================================
// 4. Rate Limiting, Early 413 Rejection, Private Cache-Control, & Signup Policy
// ============================================================================

test(
  'pre-auth IP rate limiting triggers 429 before auth and early 413 rejects oversized payloads',
  withEnv({ NODE_ENV: 'production' }, async () => {
    setRateLimitBackendForTesting(async () => ({
      allowed: false,
      remaining: 0,
      retryAfterSec: 42,
    }));

    const rlRes = createMockRes();
    await statusHandler(
      createMockReq({
        method: 'GET',
        headers: { authorization: 'Bearer some-token' },
      }),
      rlRes
    );
    assert.equal(rlRes.statusCode, 429);
    assert.equal(rlRes.headers['retry-after'], '42');

    // Allow requests through for payload-size test
    setRateLimitBackendForTesting(async () => ({
      allowed: true,
      remaining: 10,
      retryAfterSec: 0,
    }));

    const bigReq = createMockReq({
      method: 'POST',
      headers: { 'content-length': String(2 * 1024 * 1024) },
      body: { fullName: 'Test', email: 'a@b.com', password: 'longenoughpassword' },
    });
    const bigRes = createMockRes();
    await signupHandler(bigReq, bigRes);
    // Note: without configured Supabase in env, signupHandler returns 503 BEFORE body parse,
    // so test validateHandler with a mocked configured env or signupHandler when configured.
    assert.ok([413, 503].includes(bigRes.statusCode));
  })
);

test(
  'signup enforces >=10-char password and returns 413 early for oversized body when Supabase is configured',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
      SUPABASE_ANON_KEY: 'test-anon-key',
    },
    async () => {
      const shortPwRes = createMockRes();
      await signupHandler(
        createMockReq({
          method: 'POST',
          body: { fullName: 'Jane', email: 'jane@example.com', password: 'shortpw9' },
        }),
        shortPwRes
      );
      assert.equal(shortPwRes.statusCode, 400);
      assert.match(shortPwRes.body.error, /10/);

      const oversizedRes = createMockRes();
      await signupHandler(
        createMockReq({
          method: 'POST',
          headers: { 'content-length': String(2 * 1024 * 1024) },
          body: {},
        }),
        oversizedRes
      );
      assert.equal(oversizedRes.statusCode, 413);
      assert.equal(oversizedRes.headers['cache-control'], 'private, no-store');
    }
  )
);

test(
  'signup proceeds with VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY even if SUPABASE_SERVICE_ROLE_KEY is unset, while admin config stays fail-closed',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: undefined,
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      SUPABASE_ANON_KEY: undefined,
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
    },
    async () => {
      // Admin config must still report false when service role key is missing
      assert.equal(getServerSupabaseConfig().configured, false);

      const shortPwRes = createMockRes();
      await signupHandler(
        createMockReq({
          method: 'POST',
          body: { fullName: 'Jane', email: 'jane@example.com', password: 'shortpw9' },
        }),
        shortPwRes
      );
      assert.equal(shortPwRes.statusCode, 400);
      assert.match(shortPwRes.body.error, /10/);
    }
  )
);

// ============================================================================
// 5. Vercel Hobby Plan Serverless Function Budget & Consolidated Dispatchers
// ============================================================================

test('api directory stays within Vercel Hobby 12 Serverless Functions limit and dispatchers route safely', async () => {
  const apiRoot = path.resolve(process.cwd(), 'api');
  const functionFiles: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('_')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(ts|js|mjs|cjs)$/i.test(entry.name)) {
        functionFiles.push(path.relative(apiRoot, fullPath));
      }
    }
  }

  walk(apiRoot);
  assert.ok(
    functionFiles.length <= 12,
    `Expected <= 12 Vercel Serverless Functions for Hobby plan, found ${functionFiles.length}: ${functionFiles.join(', ')}`
  );

  // Unknown actions fail with 404
  const unknownAuthRes = createMockRes();
  await authDispatcher(
    createMockReq({ method: 'POST', url: '/api/auth/unknown-route' }),
    unknownAuthRes
  );
  assert.equal(unknownAuthRes.statusCode, 404);

  // Valid dispatcher routing via query.action or url path
  const subMethodRes = createMockRes();
  await subscriptionDispatcher(
    createMockReq({ method: 'POST', url: '/api/subscription/status' }),
    subMethodRes
  );
  assert.equal(subMethodRes.statusCode, 405);

  const dealUnauthRes = createMockRes();
  await dealsDispatcher(
    createMockReq({
      method: 'POST',
      url: '/api/deals/validate',
      headers: { authorization: 'Bearer invalid-token' },
      body: { brand_name: 'GlowBotanics' },
    }),
    dealUnauthRes
  );
  assert.equal(dealUnauthRes.statusCode, 401);
});

// ============================================================================
// 6. Auth Runtime Config Endpoint, Client Hydration & Login Fail-Closed Checks
// ============================================================================

test(
  '/api/auth/config returns public Supabase url + anonKey only and never exposes service-role key',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://demo-project.supabase.co',
      SUPABASE_ANON_KEY: 'public-anon-key-123',
      VITE_SUPABASE_ANON_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: 'super-secret-service-role-key',
    },
    async () => {
      const okRes = createMockRes();
      await authDispatcher(createMockReq({ method: 'GET', url: '/api/auth/config' }), okRes);
      assert.equal(okRes.statusCode, 200);
      assert.equal(okRes.body.configured, true);
      assert.equal(okRes.body.url, 'https://demo-project.supabase.co');
      assert.equal(okRes.body.anonKey, 'public-anon-key-123');
      assert.equal(JSON.stringify(okRes.body).includes('super-secret-service-role-key'), false);

      // Method enforcement
      const postRes = createMockRes();
      await authDispatcher(createMockReq({ method: 'POST', url: '/api/auth/config' }), postRes);
      assert.equal(postRes.statusCode, 405);
    }
  )
);

test(
  '/api/auth/config refuses to return anonKey if it matches SUPABASE_SERVICE_ROLE_KEY or is unconfigured',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://demo-project.supabase.co',
      SUPABASE_ANON_KEY: 'shared-secret-key',
      VITE_SUPABASE_ANON_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: 'shared-secret-key',
    },
    async () => {
      const leakedGuardRes = createMockRes();
      await authDispatcher(createMockReq({ method: 'GET', url: '/api/auth/config' }), leakedGuardRes);
      assert.equal(leakedGuardRes.statusCode, 200);
      assert.equal(leakedGuardRes.body.configured, false);
      assert.equal('anonKey' in leakedGuardRes.body, false);
      assert.equal(JSON.stringify(leakedGuardRes.body).includes('shared-secret-key'), false);
    }
  )
);

test('configureRuntimeSupabase hydrates client config at runtime and rejects placeholders', () => {
  assert.equal(configureRuntimeSupabase('https://your-project-id.supabase.co', 'your-anon-public-key'), false);
  assert.equal(
    configureRuntimeSupabase('https://ptuyangtiuhppxtwkdcy.supabase.co/rest/v1/', 'anon-runtime-key-abc'),
    true
  );
  assert.equal(isSupabaseReady(), true);
  assert.equal(getSupabaseUrl(), 'https://ptuyangtiuhppxtwkdcy.supabase.co');
  assert.equal(getSupabaseAnonKey(), 'anon-runtime-key-abc');
});

test(
  '/api/auth/login returns 503 AUTH_NOT_CONFIGURED when server Supabase credentials are missing and 400 on invalid payload',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: undefined,
      VITE_SUPABASE_URL: undefined,
      SUPABASE_ANON_KEY: undefined,
      VITE_SUPABASE_ANON_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    },
    async () => {
      const unconfiguredRes = createMockRes();
      await loginHandler(
        createMockReq({
          method: 'POST',
          body: { email: 'creator@example.com', password: 'validpassword123' },
        }),
        unconfiguredRes
      );
      assert.equal(unconfiguredRes.statusCode, 503);
      assert.equal(unconfiguredRes.body.code, 'AUTH_NOT_CONFIGURED');
    }
  )
);

// ============================================================================
// 7. Same-Origin Supabase Proxy & Timeout Resilience Tests
// ============================================================================

test('sanitizeSupabaseUrl preserves valid proxy path prefixes and strips /rest/v1 and /auth/v1 suffixes', () => {
  for (const fn of [clientSanitizeSupabaseUrl, serverSanitizeSupabaseUrl]) {
    assert.equal(fn('https://dealguard-livid.vercel.app/sb'), 'https://dealguard-livid.vercel.app/sb');
    assert.equal(fn('https://dealguard-livid.vercel.app/sb/'), 'https://dealguard-livid.vercel.app/sb');
    assert.equal(
      fn('https://dealguard-livid.vercel.app/sb/rest/v1/'),
      'https://dealguard-livid.vercel.app/sb'
    );
    assert.equal(
      fn('https://dealguard-livid.vercel.app/sb/auth/v1'),
      'https://dealguard-livid.vercel.app/sb'
    );
    assert.equal(
      fn('VITE_SUPABASE_URL="https://dealguard-livid.vercel.app/sb/rest/v1/"'),
      'https://dealguard-livid.vercel.app/sb'
    );
    assert.equal(fn('javascript:alert(1)'), '');
  }

  assert.equal(normalizeProxyPath('/sb'), '/sb');
  assert.equal(normalizeProxyPath('sb/'), '/sb');
  assert.equal(normalizeProxyPath('//evil.com'), '');
  assert.equal(normalizeProxyPath('/sb/../other'), '');
  assert.equal(normalizeProxyPath('/sb?x=1'), '');
  assert.equal(normalizeProxyPath(''), '');
});

test(
  '/api/auth/config returns same-origin proxy URL only when SUPABASE_PROXY_PATH is set',
  withEnv(
    {
      NODE_ENV: 'production',
      SUPABASE_URL: 'https://demo-project.supabase.co',
      SUPABASE_ANON_KEY: 'public-anon-key-123',
      VITE_SUPABASE_ANON_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: 'super-secret-service-role-key',
      SUPABASE_PROXY_PATH: undefined,
      APP_URL: 'https://dealguard-livid.vercel.app',
    },
    async () => {
      // Unset -> direct Supabase URL
      const directRes = createMockRes();
      await authDispatcher(
        createMockReq({
          method: 'GET',
          url: '/api/auth/config',
          headers: { host: 'app.dealguard.test', 'x-forwarded-proto': 'https' },
        }),
        directRes
      );
      assert.equal(directRes.statusCode, 200);
      assert.equal(directRes.body.url, 'https://demo-project.supabase.co');

      // Set -> same-origin proxy URL using request host/proto
      process.env.SUPABASE_PROXY_PATH = '/sb';
      const proxyRes = createMockRes();
      await authDispatcher(
        createMockReq({
          method: 'GET',
          url: '/api/auth/config',
          headers: { host: 'app.dealguard.test', 'x-forwarded-proto': 'https' },
        }),
        proxyRes
      );
      assert.equal(proxyRes.statusCode, 200);
      assert.equal(proxyRes.body.url, 'https://app.dealguard.test/sb');

      // Set without host header -> falls back to APP_URL origin + proxy path
      const fallbackRes = createMockRes();
      await authDispatcher(
        createMockReq({ method: 'GET', url: '/api/auth/config', headers: {} }),
        fallbackRes
      );
      assert.equal(fallbackRes.statusCode, 200);
      assert.equal(fallbackRes.body.url, 'https://dealguard-livid.vercel.app/sb');

      // Invalid path -> safely ignored and falls back to direct URL
      process.env.SUPABASE_PROXY_PATH = '//evil.example/sb';
      const invalidRes = createMockRes();
      await authDispatcher(
        createMockReq({
          method: 'GET',
          url: '/api/auth/config',
          headers: { host: 'app.dealguard.test', 'x-forwarded-proto': 'https' },
        }),
        invalidRes
      );
      assert.equal(invalidRes.statusCode, 200);
      assert.equal(invalidRes.body.url, 'https://demo-project.supabase.co');
    }
  )
);

test('resolveInitialSessionWithTimeout resolves within timeout when fetch never resolves and never clears stored session', async () => {
  const storedSession = { access_token: 'persisted-token', user: { id: 'u1' } };
  const store = new Map<string, string>([['sb-ptuyangtiuhppxtwkdcy-auth-token', JSON.stringify(storedSession)]]);
  let removeCalls = 0;
  let clearCalls = 0;

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { removeCalls++; store.delete(k); },
      clear: () => { clearCalls++; store.clear(); },
    },
  });

  try {
    const hangingFetch = () => new Promise<Response>(() => {});
    const timeoutFetch = createTimeoutFetch(30, hangingFetch);

    const startedAt = Date.now();
    const res = await resolveInitialSessionWithTimeout(
      async () => {
        await timeoutFetch('https://demo.supabase.co/auth/v1/user');
        return { data: { session: storedSession } };
      },
      30
    );
    const elapsedMs = Date.now() - startedAt;

    assert.equal(res.timedOut, true);
    assert.equal(res.networkError, true);
    assert.equal(res.session, null);
    assert.equal(elapsedMs < 500, true, `Expected quick timeout, took ${elapsedMs}ms`);
    assert.equal(store.has('sb-ptuyangtiuhppxtwkdcy-auth-token'), true);
    assert.equal(removeCalls, 0);
    assert.equal(clearCalls, 0);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      delete (globalThis as any).localStorage;
    }
  }

  // Also verify createTimeoutFetch passes an AbortSignal that aborts on timeout
  let seenSignal: AbortSignal | undefined;
  const signalCaptureFetch: typeof fetch = (_input, init) => {
    seenSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });
  };
  const guarded = createTimeoutFetch(25, signalCaptureFetch);
  // Node 22 unrefs AbortSignal.timeout() when no real HTTP socket is open; hold the loop briefly.
  const keepAlive = setTimeout(() => {}, 150);
  try {
    await assert.rejects(() => guarded('https://demo.supabase.co/rest/v1/deals'), /abort/i);
    assert.equal(seenSignal?.aborted, true);
  } finally {
    clearTimeout(keepAlive);
  }
});
