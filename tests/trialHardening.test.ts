import test from 'node:test';
import assert from 'node:assert/strict';

import {
  activateCardlessTrial,
  getSubscriptionStatus,
  normalizeEmailForTrialClaim,
  resetLocalSubscriptionStoresForTesting,
  setSubscriptionServiceDepsForTesting,
  SubscriptionServiceError,
  TRIAL_DURATION_MS,
} from '../src/server/subscriptionService.js';

function createHardenedTrialMockDb() {
  const subscriptions = new Map<string, any>();
  const trialClaimsByUser = new Map<string, any>();
  const trialClaimsByEmail = new Map<string, any>();
  const profiles = new Map<string, { has_used_trial: boolean }>();
  const users = new Map<string, { id: string; email: string; app_metadata: Record<string, any> }>();

  let subscriptionInsertCount = 0;
  let subscriptionUpdateCount = 0;
  let claimInsertCount = 0;
  let failAllQueries = false;

  const maybeFail = () => {
    if (failAllQueries) {
      return { data: null, error: { code: '08006', message: 'connection failure' } };
    }
    return null;
  };

  const db: any = {
    stats: () => ({ subscriptionInsertCount, subscriptionUpdateCount, claimInsertCount }),
    setFailAllQueries: (flag: boolean) => {
      failAllQueries = flag;
    },
    seedUser: (id: string, email: string) => {
      users.set(id, { id, email, app_metadata: {} });
      profiles.set(id, { has_used_trial: false });
    },
    getSubscriptionRow: (userId: string) => subscriptions.get(userId),
    getClaimRow: (userId: string) => trialClaimsByUser.get(userId),
    deleteUserAccountButKeepClaims: (userId: string) => {
      // Mirrors ON DELETE CASCADE on subscriptions/profiles while trial_claims stays intact
      subscriptions.delete(userId);
      profiles.delete(userId);
      users.delete(userId);
    },
    auth: {
      admin: {
        async getUserById(uid: string) {
          const fail = maybeFail();
          if (fail) return fail;
          const u = users.get(uid);
          if (!u) return { data: { user: null }, error: { message: 'not found' } };
          return { data: { user: { ...u, app_metadata: { ...u.app_metadata } } }, error: null };
        },
        async updateUserById(uid: string, attrs: any) {
          const fail = maybeFail();
          if (fail) return fail;
          const u = users.get(uid);
          if (!u) return { data: { user: null }, error: { message: 'not found' } };
          u.app_metadata = { ...(attrs.app_metadata || {}) };
          return { data: { user: { ...u } }, error: null };
        },
      },
    },
    from(table: string) {
      if (table === 'subscriptions') {
        return {
          select() {
            return {
              eq(col: string, val: string) {
                const exec = async () => {
                  const fail = maybeFail();
                  if (fail) return fail;
                  if (col === 'user_id') {
                    const row = subscriptions.get(val);
                    return { data: row ? { ...row } : null, error: null };
                  }
                  return { data: null, error: null };
                };
                return {
                  maybeSingle: exec,
                  limit() {
                    return { maybeSingle: exec };
                  },
                };
              },
            };
          },
          async insert(row: any) {
            const fail = maybeFail();
            if (fail) return { error: fail.error };
            // Small yield to simulate concurrent DB latency
            await new Promise((r) => setTimeout(r, 15));
            if (subscriptions.has(row.user_id)) {
              return { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
            }
            subscriptionInsertCount += 1;
            subscriptions.set(row.user_id, { ...row });
            return { error: null };
          },
          async upsert(row: any) {
            const fail = maybeFail();
            if (fail) return { error: fail.error };
            const existing = subscriptions.get(row.user_id);
            if (existing) {
              // Enforce immutability trigger semantics inside mock
              if (existing.trial_start && row.trial_start !== undefined && row.trial_start !== existing.trial_start) {
                return { error: { code: '22023', message: 'trial_start is immutable' } };
              }
              if (existing.trial_end && row.trial_end !== undefined && row.trial_end !== existing.trial_end) {
                return { error: { code: '22023', message: 'trial_end is immutable' } };
              }
              subscriptionUpdateCount += 1;
              subscriptions.set(row.user_id, { ...existing, ...row });
            } else {
              subscriptionInsertCount += 1;
              subscriptions.set(row.user_id, { ...row });
            }
            return { error: null };
          },
          update(patch: any) {
            return {
              async eq(_col: string, val: string) {
                const fail = maybeFail();
                if (fail) return { error: fail.error };
                const existing = subscriptions.get(val);
                if (existing) {
                  if (existing.trial_start && patch.trial_start !== undefined && patch.trial_start !== existing.trial_start) {
                    return { error: { code: '22023', message: 'trial_start is immutable' } };
                  }
                  if (existing.trial_end && patch.trial_end !== undefined && patch.trial_end !== existing.trial_end) {
                    return { error: { code: '22023', message: 'trial_end is immutable' } };
                  }
                  subscriptionUpdateCount += 1;
                  subscriptions.set(val, { ...existing, ...patch });
                }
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
              eq(col: string, val: string) {
                const exec = async () => {
                  const fail = maybeFail();
                  if (fail) return fail;
                  if (col === 'user_id') {
                    const row = trialClaimsByUser.get(val);
                    return { data: row ? { ...row } : null, error: null };
                  }
                  if (col === 'email_normalized') {
                    const row = trialClaimsByEmail.get(val);
                    return { data: row ? { ...row } : null, error: null };
                  }
                  return { data: null, error: null };
                };
                return {
                  maybeSingle: exec,
                  limit() {
                    return { maybeSingle: exec };
                  },
                };
              },
            };
          },
          async insert(row: any) {
            const fail = maybeFail();
            if (fail) return { error: fail.error };
            await new Promise((r) => setTimeout(r, 15));
            if (trialClaimsByUser.has(row.user_id) || trialClaimsByEmail.has(row.email_normalized)) {
              return { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
            }
            claimInsertCount += 1;
            const stored = { ...row };
            trialClaimsByUser.set(row.user_id, stored);
            trialClaimsByEmail.set(row.email_normalized, stored);
            return { error: null };
          },
          delete() {
            return {
              async eq(_col: string, val: string) {
                const row = trialClaimsByUser.get(val);
                if (row) {
                  trialClaimsByUser.delete(val);
                  trialClaimsByEmail.delete(row.email_normalized);
                }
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
              eq(_col: string, val: string) {
                const exec = async () => {
                  const fail = maybeFail();
                  if (fail) return fail;
                  return { data: profiles.get(val) || null, error: null };
                };
                return {
                  maybeSingle: exec,
                  limit() {
                    return { maybeSingle: exec };
                  },
                };
              },
            };
          },
          update(patch: any) {
            return {
              async eq(_col: string, val: string) {
                const fail = maybeFail();
                if (fail) return { error: fail.error };
                if (profiles.has(val)) {
                  profiles.set(val, { ...profiles.get(val)!, ...patch });
                }
                return { error: null };
              },
            };
          },
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  };

  return db;
}

test('normalizeEmailForTrialClaim strips gmail dots, +suffixes, and normalizes googlemail.com', () => {
  assert.equal(normalizeEmailForTrialClaim('  J.Doe+trial1@GMAIL.com '), 'jdoe@gmail.com');
  assert.equal(normalizeEmailForTrialClaim('j.d.o.e+promo@googlemail.com'), 'jdoe@gmail.com');
  assert.equal(normalizeEmailForTrialClaim('alex.smith+test@company.co'), 'alex.smith@company.co');
});

test('trial dates stay immutable with fake clock: Dec 21 -> Dec 28, idempotent on Dec 24, EXPIRED at end, rejects re-activation', async () => {
  resetLocalSubscriptionStoresForTesting();
  const db = createHardenedTrialMockDb();
  db.seedUser('u-clock-1', 'Alice.Creator+one@gmail.com');

  let currentNow = new Date('2026-12-21T10:00:00.000Z');
  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    now: () => currentNow,
  });

  // Activate on Dec 21 -> trial_end MUST be Dec 28 10:00:00.000Z (exact 7 x 24h UTC)
  const expectedStart = '2026-12-21T10:00:00.000Z';
  const expectedEnd = new Date(currentNow.getTime() + TRIAL_DURATION_MS).toISOString();
  assert.equal(expectedEnd, '2026-12-28T10:00:00.000Z');

  const first = await activateCardlessTrial('u-clock-1', 'Alice.Creator+one@gmail.com');
  assert.equal(first.success, true);
  assert.equal(first.subscription.status, 'TRIALING');
  assert.equal(first.subscription.trialEnd, expectedEnd);
  assert.equal(db.getSubscriptionRow('u-clock-1').trial_start, expectedStart);
  assert.equal(db.stats().subscriptionInsertCount, 1);
  assert.equal(db.stats().claimInsertCount, 1);

  // Log out & log back in on Dec 24: status is read-only and returns Dec 28 unchanged
  currentNow = new Date('2026-12-24T12:34:56.000Z');
  const statusDec24 = await getSubscriptionStatus('u-clock-1');
  assert.equal(statusDec24.status, 'TRIALING');
  assert.equal(statusDec24.isPremium, true);
  assert.equal(statusDec24.trialEnd, expectedEnd);
  assert.equal(db.stats().subscriptionUpdateCount, 0);

  // Calling activate again on Dec 24 returns ORIGINAL dates with alreadyActive: true and writes NOTHING
  const secondDec24 = await activateCardlessTrial('u-clock-1', 'Alice.Creator+one@gmail.com');
  assert.equal(secondDec24.alreadyActive, true);
  assert.equal(secondDec24.subscription.trialEnd, expectedEnd);
  assert.equal(db.stats().subscriptionInsertCount, 1);
  assert.equal(db.stats().subscriptionUpdateCount, 0);
  assert.equal(db.stats().claimInsertCount, 1);

  // At exact end time (now === trial_end): status is EXPIRED (active only while now < trial_end)
  currentNow = new Date('2026-12-28T10:00:00.000Z');
  const statusAtEnd = await getSubscriptionStatus('u-clock-1');
  assert.equal(statusAtEnd.status, 'EXPIRED');
  assert.equal(statusAtEnd.isPremium, false);
  assert.equal(statusAtEnd.trialEnd, expectedEnd);
  assert.equal(statusAtEnd.hasUsedTrial, true);

  // Activating again after expiry throws TRIAL_ALREADY_USED and writes NOTHING
  const statsBeforeRetry = db.stats();
  await assert.rejects(
    () => activateCardlessTrial('u-clock-1', 'Alice.Creator+one@gmail.com'),
    (err: any) => err instanceof SubscriptionServiceError && err.code === 'TRIAL_ALREADY_USED'
  );
  assert.deepEqual(db.stats(), statsBeforeRetry);

  // Re-signup with a normalized duplicate email after deleting the account is refused
  db.deleteUserAccountButKeepClaims('u-clock-1');
  db.seedUser('u-clock-2', 'alicecreator+second@googlemail.com');
  currentNow = new Date('2026-12-30T09:00:00.000Z');
  await assert.rejects(
    () => activateCardlessTrial('u-clock-2', 'alicecreator+second@googlemail.com'),
    (err: any) => err instanceof SubscriptionServiceError && err.code === 'TRIAL_ALREADY_USED'
  );
  assert.equal(db.stats().subscriptionInsertCount, 1);
  assert.equal(db.stats().claimInsertCount, 1);

  // Fail closed when DB is unreachable
  db.setFailAllQueries(true);
  await assert.rejects(
    () => getSubscriptionStatus('u-clock-2'),
    (err: any) => err instanceof SubscriptionServiceError && err.status === 503
  );
  setSubscriptionServiceDepsForTesting(null);
});

test('two parallel trial activations create exactly one trial record', async () => {
  resetLocalSubscriptionStoresForTesting();
  const db = createHardenedTrialMockDb();
  db.seedUser('u-race-1', 'race.user@gmail.com');

  const fixedNow = new Date('2026-12-21T08:00:00.000Z');
  setSubscriptionServiceDepsForTesting({
    isProduction: () => true,
    isSupabaseConfigured: () => true,
    getSupabaseAdmin: () => db,
    now: () => fixedNow,
  });

  const [r1, r2] = await Promise.all([
    activateCardlessTrial('u-race-1', 'race.user@gmail.com'),
    activateCardlessTrial('u-race-1', 'race.user@gmail.com'),
  ]);

  assert.equal(r1.success, true);
  assert.equal(r2.success, true);
  assert.equal(r1.subscription.trialEnd, '2026-12-28T08:00:00.000Z');
  assert.equal(r2.subscription.trialEnd, '2026-12-28T08:00:00.000Z');
  assert.equal(db.stats().claimInsertCount, 1);
  assert.equal(db.stats().subscriptionInsertCount, 1);
  assert.equal(Boolean(r1.alreadyActive || r2.alreadyActive), true);

  // Parallel activations from two different accounts sharing a normalized email: only one succeeds
  db.seedUser('u-dup-a', 'd.up+a@gmail.com');
  db.seedUser('u-dup-b', 'dup+b@googlemail.com');
  const dupResults = await Promise.allSettled([
    activateCardlessTrial('u-dup-a', 'd.up+a@gmail.com'),
    activateCardlessTrial('u-dup-b', 'dup+b@googlemail.com'),
  ]);
  const fulfilled = dupResults.filter((r) => r.status === 'fulfilled');
  const rejected = dupResults.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal((rejected[0] as PromiseRejectedResult).reason.code, 'TRIAL_ALREADY_USED');
  setSubscriptionServiceDepsForTesting(null);
});
