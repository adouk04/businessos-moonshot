# BusinessOS: Roadmap

Key dates: **Dec 7, 2026**: working MVP demo · **Dec 13, 2026**: final submission · after Dec 13: continued product development.
Today at time of writing: Nov 15, 2026 (22 days to demo). Check items off only when **implemented and verified**. `[~]` = code written but not yet verified.

**Priority rule:** if time is short, ship one complete, tested, deployed workflow (auth → customers/services → appointment → sale → dashboard) before any intelligence feature. Never cut auth, data isolation, or financial correctness.

## Milestone 0: Scaffold and planning (Nov 15) ✅
- [x] Inspect environment; evaluate stack and risks (DECISIONS ADR-008/009)
- [x] PRD, ARCHITECTURE, ROADMAP, DEVLOG, DECISIONS, CLAUDE.md
- [x] Draft database schema + RLS (`supabase/migrations/0001_initial_schema.sql`, not yet applied)
- [x] Next.js + TypeScript + Tailwind + shadcn/ui + Recharts + Lucide scaffold
- [x] App shell: sidebar, mobile nav, theme toggle, loading/error states, placeholder routes
- [x] Vitest + Playwright configured; money helpers tested; nav smoke e2e
- [x] Git repository initialized and committed

## Milestone 1: Foundation: auth, database, onboarding (target Nov 16-21)
- [x] Owner decisions: hosted Supabase, email confirmation off, free tiers OK (DECISIONS: Resolved decisions)
- [x] Read Next docs on authentication + cache components
- [x] Create Supabase project; apply migration 0001
- [ ] Generate DB types (currently hand-typed in `session.ts`)
- [x] Install `@supabase/ssr`, `@supabase/supabase-js`, `zod`; env handling (variables documented in README)
- [x] Register / login / logout pages and server actions (Zod-validated)
- [x] `proxy.ts` optimistic redirect; `requireBusiness()` authorization choke point
- [x] Onboarding: create business via `create_business()` RPC
- [x] Landing page for signed-out users
- [x] **Tests:** RLS isolation (two tenants, every table), composite FK rejection, form validation, e2e sign-up → onboarding → dashboard
- [x] Update CLAUDE.md status + DEVLOG

## Milestone 2: Operations (target Nov 22-30; Thanksgiving Nov 26) ✅ (Nov 29)
- [x] Domain: appointment status transitions (+ tests)
- [x] Services CRUD (price in cents, duration, active toggle)
- [x] Migration 0002: customer archiving, `completed_at` check, sale/appointment customer trigger (applied; 3 integration tests)
- [x] Customers CRUD, search/filter, archive, profile with history
- [x] Appointments: create, status updates, upcoming/past list (business-timezone, DST-safe)
- [x] Transactions: record sale (optional appointment link), record expense (category), history + date filter
- [x] Duplicate-sale prevention tested at DB and UI level
- [x] Domain: finance metrics (+ tests against hand-computed fixtures)
- [x] Dashboard: KPIs, date filter, revenue trend (Recharts), top services, recent activity, empty state
- [x] e2e: add service + customer → schedule → complete → record sale → dashboard totals match

## Milestone 3: Intelligence (target Dec 1-5)
- [x] Domain: inactive-customer detection (+ boundary tests) and Opportunities page with explanations
- [x] Settings: business profile, timezone, configurable fallback threshold / minimum visits (owner only)
- [x] Domain: pricing simulator + scenarios (+ tests) and Simulator page with labeled assumptions
- [x] Experiments: create/edit, status lifecycle, expected vs actual comparison, causation disclaimer
- [x] Business Memory: decision log (newest first), optional experiment link, edit, delete with confirmation
- [x] e2e: simulate a price change; create experiment; log decision

## Milestone 4: Release (demo on Dec 7 was cancelled; Dec 8-13 for submission)
- [x] Seed script for demonstration data (clearly marked demo business): `npm run seed:demo`
- [x] Delete with confirmation for sales and expenses
- [x] Security review (RLS audit, env/secret scan, error handling, input validation pass): docs/SECURITY_REVIEW.md
- [ ] Deploy to Vercel + Supabase (**requires owner approval**); smoke test on production
- [x] ~~Demo script and rehearsal (Dec 6-7)~~ (demo cancelled)
- [x] ~~Bug fixes from demo feedback~~ (demo cancelled)
- [x] Final docs pass: README, CLAUDE.md, PRD status, ARCHITECTURE accuracy, DEVLOG, test report (docs/TEST_REPORT.md)
- [ ] Final submission (Dec 13)

## Cut list (drop in this order if behind)
1. CSV import (not planned unless everything else is done)
2. Dark-mode polish
3. Revenue trend granularity options
4. Experiment/Memory linking UI
5. Mobile e2e coverage (keep desktop)

## Stretch / post-course
- [ ] AI-generated explanations of simulator/opportunity results (explain only; never calculate)
- [ ] Full calendar view; staff roles; multi-business switcher
- [ ] CSV import; integrations (Square, Booksy, QuickBooks)
- [ ] Additional simulators (hiring, marketing budget, operating hours)
- [ ] Controlled experiments and statistical analysis
- [ ] Optional customer outreach drafts (owner-reviewed; never automatic)
