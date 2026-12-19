import test from 'node:test';
import assert from 'node:assert/strict';

import dealsDispatcher from '../api/deals/[action].js';
import {
  hydrateDeal,
  normalizeReminderConfig,
} from '../src/lib/dealLifecycle.js';
import {
  buildBrandReminderEmail,
  buildCreatorReminderEmail,
  createUnsubscribeToken,
  EmailDeliveryError,
  verifyUnsubscribeToken,
} from '../src/server/emailService.js';
import {
  runAutomatedReminders,
  setReminderRunnerDepsForTesting,
} from '../src/server/reminderRunner.js';
import unsubscribeHandler, {
  setUnsubscribeDepsForTesting,
} from '../src/server/handlers/deals/unsubscribe.js';
import testReminderHandler, {
  setTestReminderDepsForTesting,
} from '../src/server/handlers/deals/test-reminder.js';
import { validateDealData } from '../src/server/handlers/deals/validate.js';
import {
  resetInMemoryRateLimitStoreForTesting,
  setRateLimitBackendForTesting,
} from '../src/server/rateLimiter.js';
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
    send(payload: any) {
      res.body = payload;
      return res;
    },
    end(raw?: string) {
      if (raw !== undefined && res.body === undefined) {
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
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: any;
} = {}): any {
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.headers || {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  return {
    method: opts.method || 'GET',
    url: opts.url || '/',
    query: opts.query || {},
    headers: normalizedHeaders,
    body: opts.body,
    ip: '198.51.100.12',
  };
}

function makeInMemoryReminderDb(opts: {
  deals: DbDeal[];
  profiles?: Array<{ user_id: string; full_name: string; email: string }>;
  suppressed?: Array<{ email: string; reason: string }>;
  logs?: any[];
}) {
  const deals = opts.deals.map((d) => ({ ...d }));
  const profiles = opts.profiles || [
    { user_id: 'creator-1', full_name: 'Asha Verma', email: 'asha@creator.test' },
  ];
  const suppressed = new Map<string, { email: string; reason: string }>();
  for (const s of opts.suppressed || []) {
    suppressed.set(s.email.toLowerCase(), { ...s, email: s.email.toLowerCase() });
  }
  const logs: any[] = [...(opts.logs || [])];

  const db: any = {
    logs,
    suppressed,
    deals,
    from(table: string) {
      if (table === 'deals') {
        return {
          select() {
            return {
              async neq(_col: string, val: string) {
                return { data: deals.filter((d) => d.deal_status !== val), error: null };
              },
              eq(_col: string, val: string) {
                return {
                  eq(_col2: string, val2: string) {
                    return {
                      async maybeSingle() {
                        const found = deals.find((d) => d.id === val && d.user_id === val2) || null;
                        return { data: found, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
          update(patch: any) {
            return {
              eq(_col: string, id: string) {
                return {
                  async eq() {
                    const idx = deals.findIndex((d) => d.id === id);
                    if (idx >= 0) {
                      deals[idx] = { ...deals[idx], ...patch };
                    }
                    return { error: null };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'profiles') {
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    return { data: profiles.find((p) => p.user_id === val) || null, error: null };
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'email_suppression') {
        return {
          select() {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    const hit = suppressed.get(String(val).toLowerCase()) || null;
                    return { data: hit, error: null };
                  },
                };
              },
            };
          },
          async upsert(row: { email: string; reason: string }) {
            suppressed.set(row.email.toLowerCase(), {
              email: row.email.toLowerCase(),
              reason: row.reason,
            });
            return { error: null };
          },
        };
      }

      if (table === 'email_reminder_log') {
        return {
          select() {
            return {
              async eq(_col: string, dealId: string) {
                return { data: logs.filter((l) => l.deal_id === dealId), error: null };
              },
            };
          },
          async insert(row: any) {
            const exists = logs.some(
              (l) =>
                l.deal_id === row.deal_id &&
                l.reminder_type === row.reminder_type &&
                l.scheduled_for === row.scheduled_for &&
                (l.recipient_type || 'creator') === (row.recipient_type || 'creator')
            );
            if (exists) {
              return { error: { code: '23505', message: 'duplicate key violation' } };
            }
            logs.push({ ...row });
            return { error: null };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  };

  return db;
}

function makeBaseDeal(overrides: Partial<DbDeal> = {}): DbDeal {
  return {
    id: 'deal-1',
    user_id: 'creator-1',
    brand_name: 'GlowBotanics',
    deal_amount: 45000,
    currency: 'INR',
    deliverables: '2 Instagram Reels + 3 Story frames',
    payment_due_date: '2026-12-17',
    payment_status: 'pending',
    usage_type: 'none',
    usage_start_date: null,
    usage_end_date: null,
    follow_up_date: null,
    deal_status: 'active',
    notes: 'Internal rate notes: keep confidential',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    workflow_stage: 'invoice_sent',
    reminder_config: {
      enabled: true,
      timingPreset: '3_days_before',
      deliveryMethod: 'in_app_email_draft',
      frequency: 'every_3_days',
      mode: 'auto_email',
      emailBrandContact: true,
      brandContactName: 'Maya Kapoor',
      brandContactEmail: 'finance@glowbotanics.test',
      brandConsentConfirmed: true,
      brandSendOverdue: false,
      brandReminderNote: 'Invoice #104 shared on Dec 1.',
      brandLastEmailedAt: null,
    },
    ...overrides,
  };
}

test.beforeEach(() => {
  setRateLimitBackendForTesting(null);
  resetInMemoryRateLimitStoreForTesting();
  setReminderRunnerDepsForTesting(null);
  setUnsubscribeDepsForTesting(null);
  setTestReminderDepsForTesting(null);
});

test('old reminder_config objects normalize cleanly with safe brand reminder defaults', () => {
  const legacyNormalized = normalizeReminderConfig({
    enabled: true,
    timingPreset: '7_days_before',
    deliveryMethod: 'email_draft',
    frequency: 'weekly',
    mode: 'draft_only',
  });

  assert.equal(legacyNormalized.enabled, true);
  assert.equal(legacyNormalized.mode, 'draft_only');
  assert.equal(legacyNormalized.emailBrandContact, false);
  assert.equal(legacyNormalized.brandContactName, '');
  assert.equal(legacyNormalized.brandContactEmail, '');
  assert.equal(legacyNormalized.brandConsentConfirmed, false);
  assert.equal(legacyNormalized.brandSendOverdue, false);
  assert.equal(legacyNormalized.brandReminderNote, '');
  assert.equal(legacyNormalized.brandLastEmailedAt, null);

  const hydratedLegacy = hydrateDeal({
    ...makeBaseDeal(),
    reminder_config: undefined,
    notes: 'Plain notes without DG_META',
  });
  assert.equal(hydratedLegacy.reminder_config?.emailBrandContact, false);
  assert.equal(hydratedLegacy.reminder_config?.brandConsentConfirmed, false);
});

test('brand email is sent only when toggle, consent, and valid email are all present; creator & brand messages are separate with no cc/bcc', async () => {
  const validDeal = makeBaseDeal({ id: 'deal-valid' });
  const noConsentDeal = makeBaseDeal({
    id: 'deal-no-consent',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandConsentConfirmed: false,
    },
  });
  const toggleOffDeal = makeBaseDeal({
    id: 'deal-toggle-off',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      emailBrandContact: false,
    },
  });
  const badEmailDeal = makeBaseDeal({
    id: 'deal-bad-email',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'a@b.com, c@d.com',
    },
  });

  const db = makeInMemoryReminderDb({
    deals: [validDeal, noConsentDeal, toggleOffDeal, badEmailDeal],
  });

  const sentPayloads: any[] = [];
  const summary = await runAutomatedReminders({
    todayStr: '2026-12-14', // 3 days before 2026-12-17
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  });

  assert.equal(summary.creator.sent, 4);
  assert.equal(summary.brand.sent, 1);

  const brandMsg = sentPayloads.find((p) => p.to.includes('finance@glowbotanics.test'));
  assert.ok(brandMsg, 'Expected one brand email to finance@glowbotanics.test');
  assert.deepEqual(brandMsg.to, ['finance@glowbotanics.test']);
  assert.equal(brandMsg.cc, undefined);
  assert.equal(brandMsg.bcc, undefined);
  assert.equal(brandMsg.reply_to, 'asha@creator.test');
  assert.equal(brandMsg.from, 'Asha Verma via DealGuard <reminders@dealguard.app>');
  assert.match(brandMsg.subject, /Payment reminder: GlowBotanics invoice due Dec 17, 2026/);
  assert.equal(brandMsg.text.includes('Internal rate notes'), false);
  assert.ok(brandMsg.headers['List-Unsubscribe']);
  assert.equal(brandMsg.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');

  // Creator message for deal-valid notes that the brand was also emailed, and has no cc/bcc
  const validCreatorMsg = sentPayloads.find(
    (p) => p.to.includes('asha@creator.test') && p.text.includes('Maya Kapoor')
  );
  assert.ok(validCreatorMsg, 'Creator email should mention brand contact Maya Kapoor when emailed');
  assert.equal(validCreatorMsg.cc, undefined);
  assert.equal(validCreatorMsg.bcc, undefined);
});

test('brand receives only payment reminder types (never usage_expiring or follow_up)', async () => {
  const usageAndFollowUpDeal = makeBaseDeal({
    id: 'deal-non-payment',
    payment_due_date: '2026-12-30', // neither preset (Dec 27) nor overdue on Dec 14
    usage_type: 'paid_ads',
    usage_start_date: '2026-11-01',
    usage_end_date: '2026-12-18', // 4 days left -> triggers usage_expiring
    follow_up_date: '2026-12-14', // triggers follow_up
  });

  const db = makeInMemoryReminderDb({ deals: [usageAndFollowUpDeal] });
  const sentPayloads: any[] = [];

  const summary = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  });

  assert.equal(summary.creator.sent, 2); // usage_expiring + follow_up
  assert.equal(summary.brand.sent, 0);
  assert.equal(sentPayloads.some((p) => p.to.includes('finance@glowbotanics.test')), false);
});

test('suppressed brand addresses are skipped and logged as suppressed while creator reminder still sends', async () => {
  const deal = makeBaseDeal({ id: 'deal-suppressed' });
  const db = makeInMemoryReminderDb({
    deals: [deal],
    suppressed: [{ email: 'finance@glowbotanics.test', reason: 'unsubscribed' }],
  });
  const sentPayloads: any[] = [];

  const summary = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  });

  assert.equal(summary.creator.sent, 1);
  assert.equal(summary.brand.sent, 0);
  assert.equal(summary.brand.skipped, 1);

  const creatorMsg = sentPayloads[0];
  assert.equal(creatorMsg.text.includes('We also sent a reminder'), false);

  const brandSkipLog = db.logs.find(
    (l: any) => l.deal_id === 'deal-suppressed' && l.recipient_type === 'brand'
  );
  assert.equal(brandSkipLog?.status, 'skipped');
  assert.equal(brandSkipLog?.reason, 'suppressed');
});

test('unsubscribe token verification accepts valid HMAC tokens and rejects tampered or missing tokens, persisting suppression via GET /api/deals/unsubscribe', async () => {
  const secret = 'unsub-secret-value-for-testing-only';
  const token = createUnsubscribeToken('Finance@GlowBotanics.test', secret);

  const valid = verifyUnsubscribeToken(token, secret);
  assert.equal(valid.valid, true);
  assert.equal(valid.email, 'finance@glowbotanics.test');

  const [payloadPart, sigPart] = token.split('.');
  const tamperedSig = `${sigPart.slice(0, -2)}XX`;
  assert.equal(verifyUnsubscribeToken(`${payloadPart}.${tamperedSig}`, secret).valid, false);
  assert.equal(verifyUnsubscribeToken('not-a-valid-token', secret).valid, false);
  assert.equal(verifyUnsubscribeToken('', secret).valid, false);

  const db = makeInMemoryReminderDb({ deals: [] });
  setUnsubscribeDepsForTesting({
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    unsubscribeSecret: secret,
  });

  // Missing token -> 400 minimal HTML without script tags
  const missingRes = createMockRes();
  await unsubscribeHandler(createMockReq({ method: 'GET', url: '/api/deals/unsubscribe' }), missingRes);
  assert.equal(missingRes.statusCode, 400);
  assert.equal(missingRes.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(String(missingRes.body).includes('<script'), false);

  // Tampered token -> 400
  const tamperedRes = createMockRes();
  await unsubscribeHandler(
    createMockReq({
      method: 'GET',
      url: `/api/deals/unsubscribe?token=${encodeURIComponent(`${payloadPart}.${tamperedSig}`)}`,
    }),
    tamperedRes
  );
  assert.equal(tamperedRes.statusCode, 400);

  // Valid token -> 200 and records email in email_suppression
  const okRes = createMockRes();
  await unsubscribeHandler(
    createMockReq({
      method: 'GET',
      url: `/api/deals/unsubscribe?token=${encodeURIComponent(token)}`,
    }),
    okRes
  );
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.headers['content-type'], 'text/html; charset=utf-8');
  assert.match(String(okRes.body), /unsubscribed/i);
  assert.equal(String(okRes.body).includes('<script'), false);
  assert.equal(db.suppressed.has('finance@glowbotanics.test'), true);
});

test('brand frequency caps (1 per 3 days, 3 per reminder type), duplicate run idempotency, and paid/cancelled skip work cleanly', async () => {
  const paidDeal = makeBaseDeal({ id: 'deal-paid', payment_status: 'paid' });
  const cancelledDeal = makeBaseDeal({ id: 'deal-cancelled', deal_status: 'cancelled', workflow_stage: 'cancelled' });
  const recentBrandDeal = makeBaseDeal({
    id: 'deal-recent',
    payment_due_date: '2026-12-14', // due today, preset would match or overdue
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'recent@glowbotanics.test',
      timingPreset: 'on_due_date',
      brandLastEmailedAt: '2026-12-13T09:00:00.000Z', // 1 day ago (< 3 days)
    },
  });
  const cappedTypeDeal = makeBaseDeal({
    id: 'deal-type-capped',
    payment_due_date: '2026-12-01',
    payment_status: 'overdue',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'capped@glowbotanics.test',
      brandSendOverdue: true,
      frequency: 'every_3_days',
    },
  });
  const activeDueDeal = makeBaseDeal({
    id: 'deal-active-due',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'active@glowbotanics.test',
    },
  });

  const db = makeInMemoryReminderDb({
    deals: [paidDeal, cancelledDeal, recentBrandDeal, cappedTypeDeal, activeDueDeal],
    logs: [
      {
        deal_id: 'deal-type-capped',
        user_id: 'creator-1',
        reminder_type: 'payment_overdue',
        scheduled_for: '2026-12-02',
        recipient_type: 'brand',
        status: 'sent',
      },
      {
        deal_id: 'deal-type-capped',
        user_id: 'creator-1',
        reminder_type: 'payment_overdue',
        scheduled_for: '2026-12-06',
        recipient_type: 'brand',
        status: 'sent',
      },
      {
        deal_id: 'deal-type-capped',
        user_id: 'creator-1',
        reminder_type: 'payment_overdue',
        scheduled_for: '2026-12-10',
        recipient_type: 'brand',
        status: 'sent',
      },
    ],
  });

  const sentPayloads: any[] = [];
  const deps = {
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload: any) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  };

  const firstRun = await runAutomatedReminders(deps);
  assert.equal(firstRun.brand.sent, 1); // Only deal-active-due
  assert.equal(firstRun.brand.skipped, 2); // deal-recent (3-day cooldown) + deal-type-capped (3 total cap)

  // Duplicate cron run on the same day must be idempotent (0 new emails sent)
  const secondRun = await runAutomatedReminders(deps);
  assert.equal(secondRun.totalSent, 0);
  assert.equal(secondRun.brand.sent, 0);
  assert.equal(secondRun.creator.sent, 0);
});

test('header-injection attempts in creator name, brand name, and note are neutralized and invalid brand emails rejected', () => {
  const maliciousDeal = makeBaseDeal({
    brand_name: 'Acme\r\nBcc: attacker@evil.test',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactName: 'Manager\nCc: spy@evil.test',
      brandReminderNote: '<script>alert(1)</script> Please pay soon.\r\nBcc: bad@evil.test',
    },
  });

  const built = buildBrandReminderEmail({
    deal: maliciousDeal,
    reminderType: 'payment_due_soon',
    creatorName: 'Asha\r\nBcc: hijack@evil.test <fake@evil.test>',
    creatorEmail: 'asha@creator.test',
    fromAddress: 'DealGuard <verified@dealguard.app>',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
  });

  assert.equal(/[\r\n]/.test(built.from), false);
  assert.equal(/[\r\n]/.test(built.subject), false);
  assert.equal(built.from.endsWith('<verified@dealguard.app>'), true);
  assert.equal(built.reply_to, 'asha@creator.test');
  assert.equal(built.html.includes('<script>'), false);
  assert.ok(built.html.includes('&lt;script&gt;'));

  // Server validation rejects multi-address / newline brandContactEmail and missing consent
  const multiAddr = validateDealData({
    brand_name: 'GlowBotanics',
    reminder_config: {
      enabled: true,
      mode: 'auto_email',
      emailBrandContact: true,
      brandContactEmail: 'a@b.com, evil@c.com',
      brandConsentConfirmed: true,
    },
  });
  assert.equal(multiAddr.valid, false);

  const newlineAddr = validateDealData({
    brand_name: 'GlowBotanics',
    reminder_config: {
      enabled: true,
      mode: 'auto_email',
      emailBrandContact: true,
      brandContactEmail: "a@b.com\r\nBcc: c@d.com",
      brandConsentConfirmed: true,
    },
  });
  assert.equal(newlineAddr.valid, false);

  const noConsent = validateDealData({
    brand_name: 'GlowBotanics',
    reminder_config: {
      enabled: true,
      mode: 'auto_email',
      emailBrandContact: true,
      brandContactEmail: 'finance@brand.test',
      brandConsentConfirmed: false,
    },
  });
  assert.equal(noConsent.valid, false);
});

test('creator failure never blocks independent brand send, and hard-bounced brand address is not retried for that deal', async () => {
  const deal = makeBaseDeal({ id: 'deal-bounce' });
  const db = makeInMemoryReminderDb({ deals: [deal] });

  // Creator fails, brand succeeds independently
  let callIdx = 0;
  const run1 = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      callIdx += 1;
      if (payload.to.includes('asha@creator.test')) {
        throw new EmailDeliveryError('Transient creator error', { status: 503, permanent: false });
      }
      return { id: `brand-ok-${callIdx}` };
    },
  });
  assert.equal(run1.creator.failed, 1);
  assert.equal(run1.brand.sent, 1);

  // Now simulate another deal whose brand address hard-bounces
  const bounceDeal = makeBaseDeal({
    id: 'deal-hard-bounce',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'bounced@brand.test',
    },
  });
  const bounceDb = makeInMemoryReminderDb({ deals: [bounceDeal] });

  const bounceRun1 = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => bounceDb,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      if (payload.to.includes('bounced@brand.test')) {
        throw new EmailDeliveryError('Address rejected / hard bounce', { status: 422, permanent: true });
      }
      return { id: 'creator-ok' };
    },
  });
  assert.equal(bounceRun1.brand.failed, 1);

  // Next scheduled due date (Dec 17) must NOT retry bounced@brand.test for deal-hard-bounce
  let retriedBouncedAddress = false;
  const bounceRun2 = await runAutomatedReminders({
    todayStr: '2026-12-17',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => bounceDb,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      if (payload.to.includes('bounced@brand.test')) {
        retriedBouncedAddress = true;
      }
      return { id: 'creator-ok-2' };
    },
  });
  assert.equal(retriedBouncedAddress, false);
  assert.equal(bounceRun2.brand.sent, 0);
});

test('POST /api/deals/test-reminder delivers brand_preview ONLY to creator account email and enforces subscription gate', async () => {
  const deal = makeBaseDeal({ id: 'deal-preview-1' });
  const db = makeInMemoryReminderDb({ deals: [deal] });
  const sentToCreator: any[] = [];

  setTestReminderDepsForTesting({
    authenticateRequest: async () => ({
      id: 'creator-1',
      email: 'asha@creator.test',
      user_metadata: { full_name: 'Asha Verma' },
    }),
    getSubscriptionStatus: async () => ({ isPremium: true }),
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getEmailProviderConfig: () => ({
      resendApiKey: 're_test_key',
      fromAddress: 'reminders@dealguard.app',
      appUrl: 'https://dealguard.test',
      configured: true,
    }),
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    sendEmail: async (payload) => {
      sentToCreator.push(payload);
      return { id: 'preview-msg-1' };
    },
  });

  const res = createMockRes();
  await dealsDispatcher(
    createMockReq({
      method: 'POST',
      url: '/api/deals/test-reminder',
      headers: { authorization: 'Bearer valid-token' },
      body: { dealId: 'deal-preview-1', variant: 'brand_preview' },
    }),
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.deliveredTo, 'asha@creator.test');
  assert.equal(sentToCreator.length, 1);
  assert.deepEqual(sentToCreator[0].to, ['asha@creator.test']);
  assert.equal(sentToCreator[0].to.includes('finance@glowbotanics.test'), false);
  assert.match(sentToCreator[0].subject, /Payment reminder: GlowBotanics/);
});

test('brand user daily cap limits each creator to 10 brand emails per day and logs brand_user_daily_cap', async () => {
  const creator1Deals = Array.from({ length: 12 }, (_, idx) =>
    makeBaseDeal({
      id: `deal-cap-${idx + 1}`,
      user_id: 'creator-1',
      payment_due_date: '2026-12-17',
      reminder_config: {
        ...makeBaseDeal().reminder_config!,
        brandContactEmail: `brand${idx + 1}@example.test`,
      },
    })
  );
  const creator2Deal = makeBaseDeal({
    id: 'deal-other-creator',
    user_id: 'creator-2',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'other@example.test',
    },
  });

  const db = makeInMemoryReminderDb({
    deals: [...creator1Deals, creator2Deal],
    profiles: [
      { user_id: 'creator-1', full_name: 'Asha Verma', email: 'asha@creator.test' },
      { user_id: 'creator-2', full_name: 'Riya Sen', email: 'riya@creator.test' },
    ],
  });

  const sentPayloads: any[] = [];
  const summary = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  });

  assert.equal(summary.brand.sent, 11); // 10 for creator-1 + 1 for creator-2
  assert.equal(summary.brand.skipped, 2);
  assert.equal(summary.brandSkippedByReason?.brand_user_daily_cap, 2);

  const capSkips = db.logs.filter(
    (l: any) => l.recipient_type === 'brand' && l.status === 'skipped' && l.reason === 'brand_user_daily_cap'
  );
  assert.equal(capSkips.length, 2);
});

test('brand recipient 3-day cooldown applies across different deals and logs brand_recipient_3_day_cooldown', async () => {
  const dealSameRunA = makeBaseDeal({
    id: 'deal-shared-a',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'shared@brand.test',
    },
  });
  const dealSameRunB = makeBaseDeal({
    id: 'deal-shared-b',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'shared@brand.test',
    },
  });
  // Listed BEFORE deal-prior-sent to prove preload detects later deals in the array
  const dealBlockedByPrior = makeBaseDeal({
    id: 'deal-blocked-by-prior',
    payment_due_date: '2026-12-17',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'prior@brand.test',
    },
  });
  const dealPriorSent = makeBaseDeal({
    id: 'deal-prior-sent',
    payment_due_date: '2026-12-10',
    reminder_config: {
      ...makeBaseDeal().reminder_config!,
      brandContactEmail: 'prior@brand.test',
    },
  });

  const db = makeInMemoryReminderDb({
    deals: [dealSameRunA, dealSameRunB, dealBlockedByPrior, dealPriorSent],
    logs: [
      {
        deal_id: 'deal-prior-sent',
        user_id: 'creator-1',
        reminder_type: 'payment_due_soon',
        scheduled_for: '2026-12-13', // 1 day ago (< 3 days)
        recipient_type: 'brand',
        status: 'sent',
      },
    ],
  });

  const sentPayloads: any[] = [];
  const summary = await runAutomatedReminders({
    todayStr: '2026-12-14',
    fromAddress: 'reminders@dealguard.app',
    appUrl: 'https://dealguard.test',
    unsubscribeSecret: 'test-unsub-secret-32-chars-minimum',
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    getSubscriptionStatus: async () => ({ isPremium: true }),
    sendEmail: async (payload) => {
      sentPayloads.push(payload);
      return { id: `msg-${sentPayloads.length}` };
    },
  });

  assert.equal(summary.brand.sent, 1); // Only deal-shared-a
  assert.equal(summary.brand.skipped, 2); // deal-shared-b + deal-blocked-by-prior
  assert.equal(summary.brandSkippedByReason?.brand_recipient_3_day_cooldown, 2);

  const recipientCooldownSkips = db.logs.filter(
    (l: any) =>
      l.recipient_type === 'brand' &&
      l.status === 'skipped' &&
      l.reason === 'brand_recipient_3_day_cooldown'
  );
  assert.equal(recipientCooldownSkips.length, 2);
});

