# Little Color Book

Little Color Book turns family photos into personalized coloring books. A visitor can request one free sample page, then buy a print-tonight PDF or a spiral-bound print book.

This repository is the npm workspaces monorepo for the marketing site, book builder, customer portal, admin console, async generation pipeline, and growth tooling.

The live product domain referenced in app config is `littlecolorbook.com`.

## What a new developer should know first

- Checkout amounts live in `packages/shared/src/offers.ts`. Display prices in the web app read from that catalog.
- Current catalog amounts: sample `$0`; PDF `$24.99` / `$39` / `$59` for 30 / 50 / 100 pages; print `$49` / `$54` / `$99` for the same sizes.
- Customer photo uploads and PDF exports go to private Google Cloud Storage buckets.
- Paid checkout goes through Stripe. Print fulfillment goes through Lulu.
- Sample and book pages are generated with Gemini, then checked and assembled into PDFs.
- Background work is stored in the Postgres `processing_jobs` table. `apps/web` can dispatch jobs over HTTP; `apps/worker` polls the same table.
- Admin access in production requires Neon Auth **and** a non-empty `ADMIN_EMAILS` allowlist.

A December 2026 health report is in [`docs/AUDIT-2026-12.md`](docs/AUDIT-2026-12.md).

## Stack

- Next.js 16 App Router on Vercel for the website, APIs, and cron routes
- Neon Postgres with Drizzle ORM
- Google Cloud Storage for uploads and exports
- Stripe Checkout and webhooks
- Lulu Print API
- Gemini image generation
- Resend for transactional and lifecycle email
- Optional PostHog, GA4, Vercel Analytics, Sentry, and Meta pixel / CAPI

## Workspace layout

```
apps/web                 Customer site, portal, admin, API routes, vercel.json
apps/worker              Postgres job worker
packages/shared          Offers, env parsing, GCS helpers, shared primitives
packages/db              Schema, repositories, SQL migrations
packages/pipeline        Generation planning, Gemini rendering helpers, QC
packages/pdf-templates   Cover and interior PDF templates
packages/email           Lifecycle and sequence email rendering
packages/jobs            Internal job handlers
packages/ads             Paid ads helpers
packages/creative        Creative production, tagging, video helpers
packages/meta            Meta Graph / CAPI helpers
packages/social          Organic social and DM helpers
packages/gamma           Gamma presentation client
packages/voiceover       Voiceover client
packages/mcp-server      MCP server package
scripts/                 Smoke, migrations, and ops scripts
docs/                    Setup notes and the December 2026 audit
```

## Local setup

1. Use Node.js 24 and npm 10. The CI workflow pins Node 24.
2. Copy `.env.example` to `.env` and fill in the services you need.
3. Install dependencies from the repo root:

```bash
npm install
```

4. Start the website:

```bash
npm run dev:web
```

5. Open [http://localhost:3000](http://localhost:3000).

The worker is separate:

```bash
npm run dev:worker
```

Without `DATABASE_URL`, production-mode sample and order APIs return 503. Local `next dev` can still render marketing pages.

## Everyday commands

| Command | What it does |
| --- | --- |
| `npm run dev:web` | Next.js dev server for `apps/web` |
| `npm run dev:worker` | Worker watch process |
| `npm run lint` | ESLint across the repo |
| `npm run typecheck` | Typecheck every workspace that defines the script |
| `npm test` | Run workspace unit tests |
| `npm run build` | Build every workspace that defines a build script |
| `npm run smoke` | Boot a local production server and exercise public pages plus a few APIs |
| `npm run db:generate` | Generate a Drizzle migration |
| `npm run db:studio` | Open Drizzle Studio |

CI runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` on pull requests and on `main`.

`npm run smoke` needs a built `apps/web`, a reachable database, and `APP_URL` pointing at the local server. Loopback HTTP URLs such as `http://127.0.0.1:3100` are allowed for local production boots. Public hosts still require HTTPS when `NODE_ENV=production`.

## Environment variables

Copy `.env.example`. The names below are the ones a new developer usually needs first.

Runtime:

- `APP_URL`
- `APP_URL_CANONICAL_HOST` — optional production hostname guard
- `DATABASE_URL`
- `STRIPE_SECRET_KEY`
- `STRIPE_ACCOUNT_ID`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` or `STRIPE_PUBLISHABLE_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `LULU_CLIENT_KEY`
- `LULU_CLIENT_SECRET`
- `LULU_POD_PACKAGE_ID`
- `GEMINI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY`
- `GCS_PROJECT_ID`
- `GCS_CLIENT_EMAIL`
- `GCS_PRIVATE_KEY`
- `GCS_BUCKET_UPLOADS`
- `GCS_BUCKET_EXPORTS`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `SUPPORT_EMAIL`

Auth and jobs:

- `NEON_AUTH_BASE_URL`
- `NEON_AUTH_COOKIE_SECRET`
- `ADMIN_EMAILS` — comma-separated admin allowlist; required in production
- `CRON_SECRET` or `INTERNAL_JOB_SECRET`

Optional analytics and growth keys are listed in `.env.example`. Do not commit real secrets.

## App surfaces

Public:

- `/` homepage
- `/sample` free sample signup
- `/create` book builder
- `/create/uploads` photo upload
- `/create/shipping` print shipping quotes
- `/order/[token]` customer portal
- `/refunds`

Signed-in customer:

- `/account`
- `/account/orders`
- `/account/settings`

Admin, after allowlisted sign-in:

- `/admin`
- `/admin/orders/[orderId]/generation`
- `/admin/growth`
- `/admin/metrics`
- `/admin/tickets`
- `/admin/refunds`

Health:

- `GET /api/health` returns service status
- Integration flags are included only when the request sends `Authorization: Bearer <CRON_SECRET or INTERNAL_JOB_SECRET>`

## Request and job flow

1. Sample or paid order draft is created in Postgres.
2. The browser asks `/api/uploads/presign` for a GCS upload URL, then uploads the photo.
3. Sample or paid generation is enqueued as a `processing_jobs` row.
4. The worker or an internal HTTP job route runs Gemini generation, QC, and PDF assembly.
5. Stripe webhooks mark paid orders. Print orders collect a Lulu shipping quote before checkout.
6. Lifecycle email is rendered in `packages/email` and sent through Resend.

Internal job and cron routes expect `Authorization: Bearer <secret>` or the matching internal header. In production those routes refuse to run if the secret is missing.

## Database

Schema and SQL live in `packages/db`. Typical local flow:

```bash
npm run db:generate
npm run db:migrate:apply
npm run db:migrate:verify
```

Do not run production migrations from a laptop unless that is an explicit, reviewed operations task.

## Tests

Unit tests use Vitest in most packages. `packages/pdf-templates` uses Node's test runner.

Useful focused runs:

```bash
npm test --workspace @littlecolorbook/shared
npm test --workspace @littlecolorbook/web
npm test --workspace @littlecolorbook/pipeline
```

The shared suite covers offer lookup, print quantity math, storage path helpers, and production `APP_URL` checks. Pipeline tests cover generation planning and coloring-page QC. Web tests cover CSV export, refunds, sample limits, and internal job auth.

## Deployment notes

Deploy the Vercel project with `apps/web` as the Root Directory so `apps/web/vercel.json` cron config applies.

Production checklist:

- Set `APP_URL` to the canonical HTTPS domain
- Set `APP_URL_CANONICAL_HOST` if apex/www redirects are in play
- Set `ADMIN_EMAILS`
- Set `CRON_SECRET`
- Configure GCS CORS for signed browser uploads
- Point the Stripe webhook at `/api/webhooks/stripe`
- Set `STRIPE_ACCOUNT_ID` to the expected Little Color Book Stripe account
- Configure Lulu credentials and POD package ID
- Verify the Resend sender domain
- Confirm `GET /api/cron/lulu-status` is authorized after deploy

The worker is a separate Node process (`apps/worker`) and needs the same database and storage credentials as the web app.

## Where to look in the code

| Task | Start here |
| --- | --- |
| Change a price | `packages/shared/src/offers.ts` |
| Change homepage offer cards | `apps/web/lib/consumer-content.ts` |
| Auth / admin allowlist | `apps/web/lib/auth.ts` |
| Internal job auth | `apps/web/lib/internal-jobs.ts` |
| Sample limits | `apps/web/lib/sample-limits.ts` |
| Generation plan | `packages/pipeline/src/index.ts` |
| Coloring-page QC | `packages/pipeline/src/coloring-page-qc.ts` |
| Email HTML | `packages/email/src/index.ts`, `packages/email/src/sequences.ts` |
| Schema | `packages/db/src/schema.ts` |

## Health report

See [`docs/AUDIT-2026-12.md`](docs/AUDIT-2026-12.md) for the December 2026 build, dependency, security, accessibility, and follow-up notes.
