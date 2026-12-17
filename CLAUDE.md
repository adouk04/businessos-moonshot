# CLAUDE.md: BusinessOS

@AGENTS.md

Guidance for Claude Code sessions in this repository. Keep this file accurate; update the **Current status** section at the end of every session.

## Product

**BusinessOS: "Manage smarter. Grow faster."** A SaaS platform for owners of appointment-based small service businesses (barbershops, salons, detailing, cleaning). It combines lightweight management (customers, services, appointments, sales, expenses, metrics) with growth intelligence (missed-revenue detection, pricing simulation, experiments, decision log). Loop: Manage → Analyze → Discover → Simulate → Experiment → Measure → Learn.

This is the TCSS 490 Artifact 5 "Moonshot" project (UW Tacoma) **and** the seed of a real product. Demo **Dec 7, 2026**; final submission **Dec 13, 2026**. Build for long-term maintainability, not a throwaway.

Docs: `docs/PRD.md` (what/why), `docs/ARCHITECTURE.md` (how), `docs/ROADMAP.md` (tasks), `docs/DECISIONS.md` (ADRs + risks + open decisions), `docs/DEVLOG.md` (chronological log).

## Tech stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · Recharts · Lucide · Zod (Phase 1) · Supabase (Postgres + Auth + RLS) via `@supabase/ssr` (Phase 1) · Vitest · Playwright · Vercel + Supabase deploy. AI (Claude/OpenAI) only as an optional stretch for *explaining* results.

**Next.js 16 differs from older versions** (e.g. `middleware` → `proxy.ts`; `cacheComponents` is enabled). Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code.

## Architecture in brief

Modular monolith. Layers (see ARCHITECTURE.md §2): `app/` (thin routes) → `components/` (UI) → `server/` (auth, db access, actions) → `domain/` (pure business logic, no framework imports) + `lib/` + `schemas/`.

## Repository structure

```
src/app/(app)/…     Authenticated shell + module routes (dashboard, customers, appointments, services, finances, opportunities, simulator, experiments, memory, settings)
src/components/     ui/ (shadcn), layout/ (sidebar, mobile nav, theme), shared (page-header, kpi-card, planned-feature)
src/config/nav.ts   Navigation single source of truth
src/lib/            money.ts, dates.ts (business-timezone + DST), calendar.ts (YYYY-MM-DD math), search.ts (PostgREST-safe terms), utils.ts
src/domain/         Pure calculations and rules (appointments/status.ts, finance/, opportunities/inactive.ts, simulation/pricing.ts)
src/server/         auth/session.ts (requireBusiness), db/<aggregate>.ts, actions/<aggregate>.ts
src/schemas/        Zod schemas (common.ts: idSchema, dollarsField)
supabase/migrations/ SQL migrations (applied by the owner in the Supabase SQL editor; never edit an applied one)
e2e/                Playwright specs
docs/               Project documentation
```

## Commands (Windows; run from repo root)

```
npm run dev            # dev server (http://localhost:3000)
npm run build          # production build
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest (unit/integration), single run
npm run test:watch     # Vitest watch
npm run test:e2e       # Playwright (starts its own dev server on :3100; desktop + mobile)
```

Run `typecheck`, `lint`, `test` before every commit; run `test:e2e` after UI/route changes.

## Conventions

- **Money is integer cents.** Use `src/lib/money.ts`. Never `parseFloat`, never floats for money.
- **Business logic goes in `src/domain/` as pure functions** with unit tests. No calculations in React components.
- **Every tenant table has `business_id` and RLS.** Never accept a business ID from the client without verifying membership server-side. Derive it from the session.
- **Validate all external input with Zod** in server actions/route handlers.
- **No fabricated data in the UI.** Show empty states or "—". Demo data lives only in the seed script.
- **Honest labels:** estimates are "estimates, not guaranteed"; simulations are "hypothetical"; operating surplus is **not** accounting net profit; an experiment's before/after change does not prove causation.
- **AI never calculates and never writes SQL.** Calculations are deterministic domain functions.
- Server Components by default; `"use client"` only where needed. Reuse components; avoid speculative abstractions.
- Keep dependencies minimal; ask before adding anything non-trivial.
- Commits: small, imperative subject, one logical change. Keep this file and `docs/DEVLOG.md` updated alongside code.

## Security requirements

- Server-side authorization on every data access (`requireBusiness()` pattern); RLS as second layer; `proxy.ts` is only an optimistic redirect.
- Secrets only in `.env.local` (git-ignored); document variable names in README.md (there is no `.env.example`). Service-role key is server-only and not used in user request paths. Never prefix secrets with `NEXT_PUBLIC_`.
- User-safe error messages; no stack traces/SQL to clients.
- Do not contact customers automatically. Do not deploy publicly, enable paid services, or create cloud projects without the owner's explicit approval.

## Working rules for Claude

1. Inspect before changing; don't overwrite existing work.
2. Work in small, independently testable increments; run relevant tests after each.
3. **Never claim tests pass, or a feature/deployment works, without running/verifying it.** Record untested items explicitly.
4. Keep "implemented" vs "planned" clearly separated (status below, PRD legend).
5. Ask only when a decision materially affects architecture, cost, security, or scope; otherwise choose a sensible default and record it in DECISIONS.md.
6. When blocked, explain the issue and recommend the smallest practical solution.

## Current status (update every session)

Last updated: 2026-12-16 (Session 6, demo video)

| Area | Status |
|---|---|
| Docs (PRD, ARCHITECTURE, ROADMAP, DECISIONS, DEVLOG) | Implemented |
| App shell, auth, onboarding, `requireBusiness()` | Implemented, verified (Milestone 1) |
| Schema 0001 + RLS | Applied; isolation verified by integration tests |
| Migration 0002 (archiving, `completed_at` check, sale/appointment trigger) | Applied; verified by integration tests |
| Domain: appointment status transitions | Implemented, unit tested |
| Services CRUD | **Implemented, verified** (unit + Playwright desktop/mobile) |
| Customers (CRUD, search, archive, profile history) | **Implemented, verified** |
| Appointments (book, upcoming/past, status changes) | **Implemented, verified** |
| Sales and expenses (record, history, date filter, duplicate prevention) | **Implemented, verified** |
| Finance metrics domain + dashboard (KPIs, chart, top services, activity) | **Implemented, verified** |
| Opportunities (inactive-customer detection + page) | **Implemented, verified** |
| Decision Simulator (pricing, 3 scenarios) | **Implemented, verified** |
| Settings (profile, timezone, Opportunities thresholds; owner only) | **Implemented, verified** |
| Experiments, Business Memory (decision log) | **Implemented, verified** |
| Delete with confirmation (sales, expenses, decisions) | **Implemented, verified** |
| Seed script (`npm run seed:demo`), security review (docs/SECURITY_REVIEW.md) | **Done** |
| Demo video (`node demo/record-demo.mts` → `demo/businessos-demo.mp4`, captions burned in, 60-120 s checked by ffprobe) | **Done** (104.8 s) |
| Deployment | **Not done** (needs owner approval) |

Tests last run 2026-12-13: typecheck, lint, build pass; Vitest 172/172 (incl. live-DB); Playwright 47/50 in the final full run, the 3 failures were Supabase sign-up rate limits (docs/TEST_REPORT.md). npm audit: 0.

Environment: hosted Supabase dev project (free tier: **pauses after 7 idle days**; restore it in the dashboard if tests fail with `fetch failed`). `.env.local` holds URL, anon key, service-role key (service-role used only by integration tests and e2e teardown). Email confirmation is OFF. Tests create and delete `rls-*` / `e2e-*@example.test` users.

Gotchas: avoid bash heredocs containing apostrophes (the shell tool fails to parse them); write files with the file tool. shadcn `Button` with `render={<Link/>}` produces `role="button"`; use `buttonVariants` on a `Link` for navigation. **Page pattern (ADR-011):** static `PageHeader` + data component in its own `<Suspense>`; the data component calls `requireBusiness()`. `notFound()` inside streamed content returns HTTP 200; assert the UI in tests. Don't use the generated `PageProps` type (needs `.next/types`).

**Next task:** post-course: Vercel deploy (owner approval), CSP, CAPTCHA, staff roles. Submitted Dec 13. Gotchas: the Supabase API caps responses at 1000 rows; page any query whose results feed totals (see `ledgerForRange`). Chart colors are CSS vars `--series-1/2` in globals.css. Running the whole e2e suite repeatedly can hit Supabase's sign-up rate limit (`over_request_rate_limit`); wait and rerun with `--last-failed`. If `tsc` reports stale errors, delete `tsconfig.tsbuildinfo`. Next keeps visited pages mounted but hidden: in e2e use the `field()` helper (visible-only labels) and `.filter({ visible: true })`.
