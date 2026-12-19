# DealGuard

Brand deal tracker, AI contract checker, usage rights radar, and automated payment reminder workspace for creators.

- **Problem:** Independent creators often manage sponsorships across spreadsheets, notes, and chat threads—leading to overdue invoices, expired paid-ad licensing windows going unrenewed, and missed contract red flags before signing.
- **Solution:** DealGuard centralizes every brand deal, highlights risky agreement clauses using Gemini, tracks usage rights countdowns and follow-ups, and sends automated payment reminders (to creators and, with explicit opt-in consent, brand contacts) on schedule.

## Core Features

- **Brand Deal Pipeline (`/app/deals`, `/app/deals/:id`):** Create, search, filter, and update deals with amounts, currencies, deliverables, workflow stages, payment due dates, notes, and closure outcomes.
- **AI Contract & PDF Terms Checker (`/app/terms-checker`):** Upload PDF agreements or paste contract text to extract structured deal terms, payment schedules, usage/whitelisting periods, and potential red flags with confidence indicators and non-legal notices.
- **Content Intelligence Studio (`/app/content-analyzer`):** Analyze competitor posts or URLs, identify content gaps, generate ideas, build scripts, and map content strategy.
- **Payments, Usage Rights & Follow-Ups (`/app/payments`, `/app/usage-rights`, `/app/follow-ups`):** Track pending/paid/overdue payouts, monitor organic and paid-ads licensing countdowns, and manage scheduled brand follow-ups.
- **Automated Email Reminders (Resend + Vercel Cron):** Daily scheduled cron job (`/api/deals/cron-reminders`) sends payment, usage-expiring, and follow-up reminders to creators, plus optional consent-gated payment reminders to brand contacts with one-click unsubscribe and suppression.
- **Trials & Subscriptions (`/activate`, `/app/settings`):** Cardless 7-day free trial and paid DealGuard Pro subscriptions (`₹399/month` or `₹3,599/year`) via Razorpay with cancellation and full account deletion (`/api/account/delete`).
- **Dark & Light Mode:** Persistent theme toggle with responsive desktop/mobile navigation.
- **Resilience:** Code-split lazy routes, route/root React error boundaries, and 404 handling for unknown public and `/app/*` routes.

## Architecture

```mermaid
flowchart LR
  User[Creator Browser] -->|React 19 + Vite SPA| Vercel[Vercel Hosting / Express Server]
  Vercel -->|/api/* 9 serverless functions| API[Node.js Backend]
  API -->|Auth, RLS Data, Rate Limit RPC| Supabase[(Supabase PostgreSQL)]
  API -->|Contract & Content Analysis| Gemini[Google Gemini API]
  API -->|Checkout & HMAC Webhooks| Razorpay[Razorpay Subscriptions]
  Cron[Vercel Cron 09:00 UTC] -->|Bearer CRON_SECRET| API
  API -->|Reminders & List-Unsubscribe| Resend[Resend Email API]
```

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Motion
- **Backend:** Node.js, Express (`server.ts` for local/standalone), Vercel Serverless Functions (9 files under `api/`)
- **Database & Auth:** Supabase (PostgreSQL, Row-Level Security, Email/Password & Google OAuth)
- **AI & Parsing:** `@google/genai`, `pdf-parse`
- **Payments:** Razorpay Subscriptions API & Checkout
- **Email:** Resend HTTP API
- **Testing & CI:** Node built-in test runner (`node:test` via `tsx`), GitHub Actions (`.github/workflows/ci.yml`)

## Security Highlights

All items below are implemented directly in this repository:

- **Hard-capped server surface:** 9 Vercel serverless functions under `api/` (`account/delete`, `auth/[action]`, `content`, `deals/[action]`, `deals/extract-pdf`, `health`, `plans/setup`, `subscription/[action]`, `webhooks/razorpay`).
- **HTTP security headers (`vercel.json`):** HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, and Content Security Policy (with separate strict CSP and `Cache-Control: private, no-store` on `/api/*`).
- **Immutable 7-day trials (`supabase-trial-hardening-migration.sql`, `src/server/subscriptionService.ts`):** Server-enforced `trial_end = trial_start + 7 days (UTC)`, `BEFORE UPDATE` immutability trigger on `public.subscriptions`, service-role-only `public.trial_claims` table keyed by `user_id` (no cascade delete) and normalized email, fail-closed DB error handling, and read-only status checks.
- **Profile flag protection (`supabase-profile-protect-migration.sql`):** `BEFORE INSERT OR UPDATE` trigger blocks non-`service_role` callers from setting `profiles.has_used_trial = true` on insert or modifying it on update.
- **Razorpay webhook & payment verification (`api/webhooks/razorpay.ts`, `src/server/razorpayClient.ts`, `src/server/subscriptionService.ts`):** Server-side HMAC signature verification, replay deduplication via `subscription_webhook_events`, and live subscription ownership checks.
- **SSRF protection (`src/server/ssrfGuard.ts`):** Blocks private/internal targets when fetching public URLs in Content Analyzer.
- **Rate limiting (`src/server/rateLimiter.ts`):** Upstash Redis when configured, falling back to Supabase Postgres `check_rate_limit` RPC.
- **Email reminder abuse controls (`src/server/reminderRunner.ts`, `src/server/emailService.ts`):** Explicit creator permission gate, HMAC-signed one-click unsubscribe (`timingSafeEqual`) backed by service-role-only `public.email_suppression`, no `cc`/`bcc`, per-run global cap (default 100), per-user daily brand cap (10/day), per-deal 3-day cooldown, cross-deal per-recipient 3-day cooldown, per-type cap (3 total), and permanent-bounce no-retry tracking.
- **No client-side secret leakage:** Gemini, Resend, Razorpay secret/webhook keys, cron/unsubscribe secrets, and Supabase service-role credentials are read server-side only.

## Local Setup & Environment Variables

### 1. Install and configure

```bash
npm install
cp .env.example .env
```

### 2. Environment variable reference

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server | Google Gemini API key for contract and content analysis |
| `APP_URL` | Server | Public base URL of the deployment |
| `SUPABASE_URL` | Server | Supabase project URL (trailing `/rest/v1/` is stripped automatically) |
| `VITE_SUPABASE_URL` | Client | Supabase project URL exposed to the browser |
| `VITE_SUPABASE_ANON_KEY` | Client | Supabase public anon key |
| `SUPABASE_ANON_KEY` | Server | Optional server-side mirror of the public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Privileged Supabase key (never prefix with `VITE_`) |
| `UPSTASH_REDIS_REST_URL` | Server (optional) | Upstash Redis URL for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Server (optional) | Upstash Redis bearer token |
| `VITE_RAZORPAY_KEY_ID` | Client | Public Razorpay Key ID for Checkout |
| `RAZORPAY_KEY_ID` | Server | Razorpay Key ID |
| `RAZORPAY_KEY_SECRET` | Server | Razorpay API secret |
| `RAZORPAY_WEBHOOK_SECRET` | Server | Secret for verifying Razorpay webhook signatures |
| `RAZORPAY_MONTHLY_PLAN_ID` | Server | Monthly Pro plan ID |
| `RAZORPAY_PLAN_ID` | Server (optional) | Fallback alias for the monthly plan ID |
| `RAZORPAY_YEARLY_PLAN_ID` | Server | Yearly Pro plan ID |
| `RESEND_API_KEY` | Server | Resend API key for automated reminders |
| `EMAIL_FROM` | Server | Verified sender address in Resend |
| `CRON_SECRET` | Server | Bearer secret validating `/api/deals/cron-reminders` |
| `UNSUBSCRIBE_SECRET` | Server (optional) | HMAC secret for brand unsubscribe tokens (falls back to `CRON_SECRET`) |

### 3. Database migrations (Supabase SQL Editor)

Run these idempotent SQL files in order on a fresh database (or apply only the new migrations on an existing one):

1. `supabase-schema.sql`
2. `supabase-subscription-migration.sql`
3. `supabase-workflow-migration.sql`
4. `supabase-email-reminders-migration.sql`
5. `supabase-trial-hardening-migration.sql`
6. `supabase-profile-protect-migration.sql`

### 4. Run locally

```bash
npm run dev
```

Runs the Express API and Vite frontend together on `http://localhost:3000`.

## Running Checks & Tests

```bash
npm run lint     # TypeScript strict check (tsc --noEmit)
npm test         # Security, workflow, email reminder, and trial hardening tests
npm run build    # Vite client bundle (dist/) + bundled server (dist-server/)
```

GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`, `npm test`, and `npx vite build` on Node 22 for every push and pull request.

## Deployment & Cron

- **Hosting:** Deployed on Vercel using `vercel.json` for SPA rewrites (`/(?!api/).*` → `/index.html`), security headers, and cron scheduling.
- **Daily cron job:** `0 9 * * *` (09:00 UTC daily) calls `/api/deals/cron-reminders` with `Authorization: Bearer <CRON_SECRET>`.
- **Standalone server:** `npm run build && npm start` runs `dist-server/server.js`.

## Known Limitations

- Trial claim email normalization strips `+suffix` on all domains (in addition to Gmail/Googlemail dot stripping), which may treat distinct `+alias` addresses on non-Gmail providers as the same claimant.
- Automated brand reminders rely on the creator confirming permission via checkbox rather than a brand-side confirmation step (see Roadmap).
- Contract analysis is informational only and is not legal advice.

## Roadmap

- **Brand email double opt-in:** Require the brand contact to confirm receiving automated payment reminders via a one-time link before any scheduled payment reminder is sent.
- Invoice PDF generation and payment receipt attachments.
- Custom reminder templates per deal and per currency.
- Expanded multi-currency reporting and export.

## Hackathon Disclosure

- **Built before the event:** TODO — list components, schemas, or features that existed prior to the hackathon start date.
- **Built during the event:** TODO — list features, hardening changes, tests, and documentation built during the hackathon window.
- **Third-party services & libraries:** React, Vite, Tailwind CSS, Supabase, Google Gemini API, Razorpay, Resend, Lucide React, Motion, `pdf-parse`.

## Additional Documentation

- [docs/APPLY-THIS.md](docs/APPLY-THIS.md) — SQL migration and setup notes
- [docs/walkthrough.md](docs/walkthrough.md) — Detailed feature walkthrough
