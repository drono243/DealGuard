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

## Product Flow

**Legend:** `([Rounded])` entry point, trigger, or terminal state · `[Rectangle]` page, step, or handler · `{Diamond}` decision or server check · `[(Cylinder)]` database table or store · `[[Subroutine]]` external API or modal.

### 1. User journey

End-to-end navigation from the public landing page through authentication, subscription gating, every `/app` route, and fallback pages.

```mermaid
flowchart TD
  U_Visitor(["Visitor"]) --> U_Landing["Landing page /"]
  U_Landing --> U_Legal["Public legal pages (8 routes)"]
  U_Landing --> U_Auth["Sign up /signup or Log in /login"]
  U_Auth --> U_Verify{"Email verified?"}
  U_Verify -->|"No (if required by Supabase)"| U_CheckEmail["Confirm email link to /activate"]
  U_CheckEmail --> U_Access{"Active trial or subscription?"}
  U_Verify -->|"Yes or Google OAuth"| U_Access
  U_Access -->|"No"| U_Activate["Activate page /activate"]
  U_Access -->|"No (direct access allowed)"| U_Settings["Settings /app/settings"]
  U_Activate -->|"Start trial or upgrade"| U_App["Workspace /app"]
  U_Access -->|"Yes"| U_App
  U_App --> U_Overview["Overview /app"]
  U_App --> U_Deals["Deals /app/deals and /app/deals/:id"]
  U_App --> U_Terms["Terms Checker /app/terms-checker"]
  U_App --> U_Content["Content Analyzer /app/content-analyzer"]
  U_App --> U_Payments["Payments /app/payments"]
  U_App --> U_Usage["Usage Rights /app/usage-rights"]
  U_App --> U_FollowUps["Follow-ups /app/follow-ups"]
  U_App --> U_Settings
  U_Landing -.->|"Unknown path"| U_404(["404 page (public or in-app shell)"])
  U_App -.->|"Unknown /app/* path"| U_404
```

The eight public legal routes are `/privacy`, `/terms`, `/refund-policy`, `/cookie-policy`, `/disclaimer`, `/copyright`, `/acceptable-use`, and `/legal-contact`. Unauthenticated visits to `/app/*` save the requested path and redirect to `/login`; authenticated users without an active trial or paid plan are redirected to `/activate` except on `/app/settings`.

### 2. Deal lifecycle

How a deal moves from creation and validation through workflow stages, payment status, usage rights, follow-ups, and closure outcomes.

```mermaid
flowchart TD
  D_Start(["Create deal"]) --> D_Manual["Manual entry in AddDealModal"]
  D_Start --> D_Smart["Smart Fill: extract-pdf then extract-deal"]
  D_Terms[["Terms Checker: analyze-terms (pre-sign)"]] -.->|"Separate review flow"| D_Start
  D_Manual --> D_Validate["POST /api/deals/validate"]
  D_Smart --> D_Validate
  D_Validate --> D_DB[("Supabase deals table (reminder_config JSONB)")]
  D_DB --> D_Draft["Stage: draft"]
  D_Draft --> D_Active["Stage: active"]
  D_Active --> D_Delivered["Stage: delivered"]
  D_Delivered --> D_Invoice["Stage: invoice_sent"]
  D_Invoice --> D_Pay{"Payment status"}
  D_Pay --> D_Pending["pending"]
  D_Pay --> D_Overdue["overdue (status or stage)"]
  D_Pay --> D_Paid["paid (status or stage)"]
  D_DB --> D_Rights["Stage: rights_expiring (0 to 30 days left)"]
  D_DB --> D_Follow["Follow-up date tracked"]
  D_Paid --> D_Outcome{"Closure outcome"}
  D_Overdue --> D_Outcome
  D_Rights --> D_Outcome
  D_Outcome --> D_Renewed["renewed (links new follow-on deal)"]
  D_Outcome --> D_Closed["closed (paid_closed or archived)"]
  D_Outcome --> D_Cancelled["cancelled (cancelled_no_pay)"]
```

All ten `WorkflowStage` values (`draft`, `active`, `delivered`, `invoice_sent`, `overdue`, `paid`, `rights_expiring`, `renewed`, `closed`, `cancelled`) and all three `PaymentStatus` values (`pending`, `paid`, `overdue`) map down to three DB `deal_status` values (`active`, `completed`, `cancelled`). When `reminder_config` is absent on legacy rows, metadata falls back to a `DG_META` marker inside `notes`; supported deal currencies are `INR`, `USD`, `EUR`, `GBP`, `AUD`, `CAD`, `SGD`, and `AED`.

### 3. Trial and subscription flow

Server-enforced lifecycle for the 7-day cardless trial, Razorpay paid upgrades, cancellation, and webhook state updates.

```mermaid
flowchart TD
  S_User(["Authenticated user"]) --> S_Pick{"Action on /activate or /app/settings"}
  S_Pick -->|"Start trial"| S_TrialAPI["POST /api/subscription/trial (server)"]
  S_TrialAPI --> S_Eligible{"Email verified and no prior trial_claims? (server)"}
  S_Eligible -->|"No"| S_Block["Reject: verify email or TRIAL_ALREADY_USED"]
  S_Eligible -->|"Yes (atomic claim)"| S_Trialing["TRIALING: 7 x 24h UTC (immutable dates)"]
  S_Trialing --> S_ExpiredCheck{"now past trial_end? (server read-only)"}
  S_ExpiredCheck -->|"Yes"| S_Expired["EXPIRED: upgrade prompt on /activate"]
  S_Pick -->|"Upgrade"| S_Create["POST /api/subscription/create (monthly INR 399 or yearly INR 3599)"]
  S_Expired --> S_Create
  S_Create --> S_Checkout[["Razorpay Checkout modal"]]
  S_Checkout --> S_Verify["POST /api/subscription/verify (server HMAC check)"]
  S_Verify --> S_Active["ACTIVE (DealGuard Pro)"]
  S_Active --> S_Cancel["POST /api/subscription/cancel (cancel_at_period_end)"]
  S_Webhook[["Razorpay POST /api/webhooks/razorpay"]] --> S_WHCheck{"HMAC valid and event_id unseen? (server)"}
  S_WHCheck -->|"Yes"| S_WHMap["Update DB status: trialing, active, pending, halted, cancelled, completed"]
  S_WHMap --> S_Status["GET /api/subscription/status (server read-only)"]
  S_Active --> S_Status
  S_Trialing --> S_Status
  S_Cancel --> S_Status
```

Trial dates are locked by a `BEFORE UPDATE` trigger on `public.subscriptions` and backed by `public.trial_claims` (with no cascade delete on `user_id`), so status polling never creates or resets a trial. Paid upgrades support monthly (`₹399/month`) and yearly (`₹3,599/year`) plans; webhook events handled are `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `invoice.paid`, `subscription.pending`, `payment.failed`, `subscription.halted`, `subscription.cancelled`, and `subscription.completed`.

### 4. Automated email reminder flow

Daily Vercel Cron execution, creator reminder triggers, optional consent-gated brand contact branch, abuse caps, and unsubscribe suppression.

```mermaid
flowchart TD
  R_Cron(["Vercel Cron daily 09:00 UTC"]) --> R_Auth{"Bearer CRON_SECRET valid? (timingSafeEqual)"}
  R_Auth -->|"No"| R_401(["401 Unauthorized"])
  R_Auth -->|"Yes"| R_Load[("Load non-cancelled deals: enabled and mode auto_email")]
  R_Load --> R_Sub{"Creator isPremium? (server check)"}
  R_Sub -->|"No"| R_SkipSub["Skip deal: inactive subscription"]
  R_Sub -->|"Yes"| R_Trig{"Evaluate 4 triggers"}
  R_Trig --> R_PaySoon["payment_due_soon (preset or due date)"]
  R_Trig --> R_Overdue["payment_overdue (once, 3d, weekly, biweekly)"]
  R_Trig --> R_Usage["usage_expiring (0 to 7 days, creator only)"]
  R_Trig --> R_Follow["follow_up (active deal due, creator only)"]
  R_PaySoon --> R_Creator[["Send creator email via Resend"]]
  R_Overdue --> R_Creator
  R_Usage --> R_Creator
  R_Follow --> R_Creator
  R_PaySoon --> R_BrandOpt{"Brand opt-in, consent, valid email, unsuppressed, no bounce?"}
  R_Overdue --> R_BrandOpt
  R_BrandOpt -->|"No"| R_BrandSkip["Skip brand send and log reason"]
  R_BrandOpt -->|"Yes"| R_BrandOD{"Overdue requires brandSendOverdue true"}
  R_BrandOD -->|"Pass"| R_Caps{"Caps: 100/run, 10/user/day, 3d deal and recipient cooldown, 3/type"}
  R_Caps -->|"Hit"| R_BrandSkip
  R_Caps -->|"Pass"| R_BrandSend[["Send brand email via Resend (Reply-To creator, List-Unsubscribe)"]]
  R_BrandSend -.->|"One-click unsubscribe"| R_Unsub["GET/POST /api/deals/unsubscribe writes email_suppression"]
  R_Creator --> R_Log[("Write email_reminder_log and update lastEmailedAt fields")]
  R_BrandSend --> R_Log
  R_BrandSkip --> R_Log
```

Brand emails send independently from creator emails with no `cc` or `bcc`, and permanent recipient failures are recorded as `no_retry` per address hash on that deal. The `payment_due_soon` timing presets are `on_due_date`, `3_days_before`, `7_days_before`, and `14_days_before`.

### 5. Request flow and API map

All nine Vercel serverless function entry points under `api/`, their dispatched actions, protections, and external dependencies.

```mermaid
flowchart TD
  A_Browser(["Creator browser (SPA)"]) --> A_Vercel["Vercel routing, CSP headers, /api/*"]
  A_Cron(["Vercel Cron"]) --> A_Deals
  A_RzpIn(["Razorpay webhook"]) --> A_WH
  A_Vercel --> A_Health["api/health.ts: GET probe (IP 60/min)"]
  A_Vercel --> A_Auth["api/auth/[action].ts: config, login, signup, resend (IP and email limits)"]
  A_Vercel --> A_Delete["api/account/delete.ts: POST delete (Auth, 5/min, DELETE confirm)"]
  A_Vercel --> A_Plans["api/plans/setup.ts: POST admin (Auth, ALLOW_PLAN_SETUP)"]
  A_Vercel --> A_Sub["api/subscription/[action].ts: trial, create, verify, cancel, status (Auth, limits)"]
  A_Vercel --> A_WH["api/webhooks/razorpay.ts: POST (HMAC, 1 MB cap, replay dedupe)"]
  A_Vercel --> A_Deals["api/deals/[action].ts: validate, analyze-terms, extract-deal, test-reminder, unsubscribe, cron-reminders"]
  A_Vercel --> A_PDF["api/deals/extract-pdf.ts: POST PDF max 20 MB (Auth, isPremium, 20s timeout)"]
  A_Vercel --> A_Content["api/content.ts: POST 5 modes (Auth, isPremium, ssrfGuard)"]
  A_Health --> A_Supa[("Supabase Auth and Postgres")]
  A_Auth --> A_Supa
  A_Delete --> A_Supa
  A_Delete --> A_Rzp[["Razorpay API"]]
  A_Plans --> A_Rzp
  A_Sub --> A_Supa
  A_Sub --> A_Rzp
  A_WH --> A_Supa
  A_Deals --> A_Supa
  A_Deals --> A_Gemini[["Google Gemini API"]]
  A_Deals --> A_Resend[["Resend Email API"]]
  A_PDF --> A_Supa
  A_PDF --> A_Parser["pdf-parse (local)"]
  A_Content --> A_Supa
  A_Content --> A_Gemini
  A_Content --> A_Web[["Public URLs via ssrfGuard"]]
```

Every `api/deals/[action].ts` action enforces its own guard: `validate` (Auth, user 60/min), `analyze-terms` and `extract-deal` (Auth, user 20/min, `isPremium`), `test-reminder` (Auth, user 5/10min, `isPremium`, creator email only), `unsubscribe` (HMAC token via `timingSafeEqual`), and `cron-reminders` (Bearer `CRON_SECRET` via `timingSafeEqual`). The five `api/content.ts` modes are `analyze`, `gaps`, `ideas`, `script`, and `strategy`.

### 6. Project structure

Trimmed layout of existing files and directories in the repository.

```text
.
├── .github/workflows/ci.yml              # CI: npm ci, lint, test, vite build
├── api/                                  # 9 Vercel serverless function entry points
│   ├── account/delete.ts                 # Permanent account deletion
│   ├── auth/[action].ts                  # config, login, signup, resend
│   ├── deals/
│   │   ├── [action].ts                   # validate, analyze-terms, extract-deal, test-reminder, unsubscribe, cron-reminders
│   │   └── extract-pdf.ts                # PDF text extraction (<= 20 MB)
│   ├── plans/setup.ts                    # Admin-gated Razorpay plan creator
│   ├── subscription/[action].ts          # trial, create, verify, cancel, status
│   ├── webhooks/razorpay.ts              # Razorpay HMAC webhook receiver
│   ├── content.ts                        # Content Intelligence Studio API
│   └── health.ts                         # Health and optional auth probe
├── docs/
│   ├── APPLY-THIS.md                     # Migration and setup checklist
│   └── walkthrough.md                    # Detailed feature walkthrough
├── public/                               # Static assets, icons, robots.txt, sitemap.xml
├── src/
│   ├── components/                       # Shared shell, modals, plan cards, landing sections
│   ├── contexts/                         # Auth, Deals, Router, Subscription, Theme providers
│   ├── data/mockData.ts                  # Landing preview sample data
│   ├── lib/                              # brandEmailPreview, dealLifecycle, razorpay, supabase
│   ├── pages/                            # Auth pages, ActivatePage, 8 public legal pages
│   │   └── app/                          # 9 workspace views (Overview through Settings)
│   ├── server/
│   │   ├── handlers/                     # Action dispatchers (auth/, deals/, subscription/)
│   │   └── *.ts                          # Core services (subscription, reminder, email, gemini, ssrf, rate limit)
│   ├── App.tsx                           # Route definitions and auth/subscription guards
│   ├── main.tsx                          # React entry point
│   ├── index.css                         # Tailwind v4 styles and design tokens
│   └── types.ts                          # Shared TypeScript types and enums
├── tests/                                # node:test suites (email, security, trial, workflow)
├── index.html                            # SPA HTML shell
├── server.ts                             # Local Express + Vite / standalone server
├── vercel.json                           # Security headers, CSP, cron schedule, rewrites
├── vite.config.ts                        # Vite build configuration
├── tsconfig.json                         # TypeScript compiler config
├── package.json                          # Scripts and dependencies
├── .env.example                          # Required environment variable template
├── supabase-schema.sql                   # Core tables and RLS policies
├── supabase-subscription-migration.sql   # Subscriptions and webhook tables
├── supabase_subscriptions.sql            # Legacy/alternate subscriptions SQL file
├── supabase-workflow-migration.sql       # Workflow stages and closure columns
├── supabase-email-reminders-migration.sql # Reminder log and email_suppression table
├── supabase-trial-hardening-migration.sql # trial_claims table and immutability trigger
├── supabase-profile-protect-migration.sql # Protect profiles.has_used_trial from client writes
└── README.md                             # Project documentation
```

Notice `supabase_subscriptions.sql` uses an underscore while the other six migration files use hyphens; it is kept in the tree because it exists in the repository root.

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

## Indian ISP / Supabase Blocking

Some Indian mobile and broadband networks (e.g., Jio, Airtel, ACT) intermittently block or throttle `*.supabase.co`. To keep email/password login, session refresh, and deal queries working without a VPN:

- **Same-origin proxy (`vercel.json`):** Rewrites `/sb/auth/v1/:path*` and `/sb/rest/v1/:path*` to the Supabase project with `Cache-Control: private, no-store` on `/sb/(.*)`. Only those two prefixes are proxied (no storage, functions, or other paths).
- **Environment variable (`SUPABASE_PROXY_PATH`):** Set `SUPABASE_PROXY_PATH="/sb"` in Vercel (and optionally `VITE_SUPABASE_PROXY_PATH="/sb"` at build time for instant startup). When set, `/api/auth/config` returns `<app-origin>/sb` for the browser client; server-side code (`supabaseAdmin`, `subscriptionService`, cron, webhooks) continues using the direct `SUPABASE_URL`. Leaving it unset preserves direct Supabase behavior.
- **Timeouts & recovery:** Browser Supabase requests abort after 10 seconds, and initial session lookup times out after 5 seconds without blocking the landing page or clearing a stored session. If unreachable, protected routes display `"Having trouble connecting. Retrying..."` with a Retry button while retrying in the background.
- **Google sign-in limitation:** Google OAuth still redirects through the direct `*.supabase.co` callback, which can fail on networks that block Supabase. On unreachable networks, a note appears below the Google button recommending email and password login instead.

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
