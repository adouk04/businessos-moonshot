# BusinessOS: Development Log

Chronological. Newest entries at the bottom. Each entry: work completed, decisions, problems, tests, next steps. Only record verified facts.

---

## 2026-11-15: Session 1: Planning and scaffold

**Work completed**
- Inspected environment: Node v26.13.0, npm 11.20.0, git 2.56.0; target directory contained other coursework (left untouched); created `businessos/` as its own git repo.
- Scaffolded Next.js (`create-next-app`: TypeScript, Tailwind, ESLint, App Router, `src/`, `@/*` alias, npm, Turbopack).
- Initialized shadcn/ui; added `card badge separator sheet tooltip skeleton`. Installed `recharts`, `lucide-react`, `vitest`, `@playwright/test` (+ Chromium).
- Built app shell: responsive sidebar (desktop) / sheet nav (mobile), theme toggle with no-flash init script, `(app)` route group with `loading.tsx` and `error.tsx`, nine placeholder module routes labeled "Planned", dashboard with KPI cards rendering "—" (no fake numbers).
- Wrote `src/lib/money.ts` (integer-cent format/parse) with unit tests.
- Wrote draft schema + RLS in `supabase/migrations/0001_initial_schema.sql` (**not applied**; no Supabase project exists yet).
- Wrote CLAUDE.md, PRD, ARCHITECTURE, ROADMAP, DECISIONS, this log.

**Technical decisions** (details in DECISIONS.md)
- Modular monolith; pure domain functions; server-derived business context + RLS; integer cents; composite FKs; derived data computed on demand.
- Deferred installing `@supabase/*` and `zod` to Phase 1 (not needed by the scaffold).
- Used `next.config.ts` `redirects` for `/` → `/dashboard` instead of a `redirect()` page, which logged a prerender error in dev under `cacheComponents`.

**Problems encountered**
- `npm i vitest ...` failed with ERESOLVE: Vitest 5 needs `@types/node` ≥ 22; scaffold had ^20. Fixed by bumping `@types/node` to ^24. Dropped unneeded extras (jsdom, testing-library, vite-tsconfig-paths, plugin-react) to keep dependencies minimal.
- shadcn generated `import { cn } from "cn"`. Verified via `npm view` that the package is maintained by the shadcn team before keeping it.
- Vite warned about ESM config in `vitest.config.ts`; renamed to `.mts`.
- `npm audit`: 7 moderate advisories, all in the shadcn CLI dependency tree; no non-breaking fix. Logged in ADR-008.
- A bash heredoc containing the SQL file failed (quoting); wrote the file with the editor tool instead.

**Tests performed (all run, results observed)**
- `npm run typecheck`: pass
- `npm run lint`: pass
- `npm test` (Vitest): 1 file, 5 tests passed
- `npm run build`: succeeded; all routes prerendered as static
- `npx playwright test` (desktop + mobile Chromium): 6 passed (root redirect, no fabricated numbers on dashboard, navigation reaches all nine modules)
- Manual visual check via screenshots (desktop light, mobile dark): layout renders correctly
- **Not tested:** the SQL migration has not been executed against any Postgres; RLS is unverified until Phase 1.

**Next steps**
- Get owner decisions on the three open items in DECISIONS.md.
- Phase 1: Supabase project, apply migration, auth, onboarding, RLS tests.

---

## 2026-11-15: Session 1 (cont.): Milestone 1 code, pending live verification

**Owner decisions received:** hosted Supabase project (owner creates it and supplies keys), email confirmation off for the demo, free-tier Supabase/Vercel approved. Recorded in DECISIONS.md (resolved decisions + ADR-010).

**Work completed (code written; NOT yet run against a live Supabase project)**
- Installed `zod`, `@supabase/supabase-js`, `@supabase/ssr`, `server-only`; added shadcn `input`, `label`.
- `src/lib/supabase/{env,server,proxy}.ts`, `src/proxy.ts` (session refresh + optimistic redirects).
- `src/server/auth/session.ts`: `getUser`, `requireUser`, `getBusinessContext`, `requireBusiness`.
- Server actions: `signUp`, `signIn`, `signOut`, `createBusiness` (RPC). Zod schemas in `src/schemas/`.
- UI: landing page, `/login`, `/register`, `/onboarding`, authenticated layout with business name + sign-out.
- Tests written: `src/schemas/auth.test.ts` (validation), `src/server/db/rls.integration.test.ts` (11 isolation/constraint tests against a live DB, skipped without keys), Playwright `e2e/auth.spec.ts` and updated `e2e/navigation.spec.ts` (sign up real users; teardown deletes them).

**Problems encountered**
- Repeated bash-heredoc failures caused by apostrophes in file text; switched to the file-writing tool for source and doc files.
- The earlier navigation e2e test no longer applied because every app route now requires sign-in; it was rewritten to register a user first.

**Tests performed (run, results observed)**
- `npm run typecheck`: pass. `npm run lint`: pass.
- `npm test`: 12 passed, 11 skipped (the skipped ones are the live-DB isolation tests, so **isolation is still unverified**).
- **Not yet run:** `npm run build` with auth, Playwright e2e, RLS integration tests, the SQL migration (all need the Supabase project).

**Next steps**
- Owner creates the Supabase project, runs migration 0001 in the SQL editor, disables email confirmation, and puts the URL, anon key and service-role key in `.env.local`.
- Then: run the integration tests and e2e, fix what breaks, mark Milestone 1 items done in ROADMAP.

---

## 2026-11-15: Session 1 (cont.): Milestone 1 verified against live Supabase

**Setup:** owner created the hosted Supabase project, ran migration 0001 in the SQL editor, disabled email confirmation, and saved keys in `.env.local` (git-ignored; first save was an empty file, fixed by the owner).

**Problems found by running the tests (and fixed)**
- **Accessibility bug:** `<Button render={<Link/>} nativeButton={false}>` rendered the landing-page links with `role="button"`, so they were not exposed as links. Replaced with `<Link className={buttonVariants(...)}>`. Lesson: with Base UI buttons, use `buttonVariants` on a real `Link` for navigation.
- Test bug: `getByRole("alert")` also matched Next's route announcer; scoped to `form [role=alert]`.

**Tests performed (run, results observed)**
- `npm run typecheck`, `npm run lint`: pass
- `npm test`: 3 files, **23 passed**, 0 skipped, including all 11 live-DB isolation tests (cross-tenant read/insert/update/delete/move denied, composite FK rejects cross-tenant link, duplicate sale rejected by unique index, expense with appointment/customer rejected, non-positive amounts rejected, direct inserts into businesses/business_members denied, anonymous sees nothing)
- `npm run build`: pass; proxy registered; app routes use partial prerender
- `npx playwright test`: **18 passed** (desktop + mobile): landing, signed-out redirects, validation messages, generic bad-credentials message, register -> onboard -> dashboard -> sign out -> sign in, no-business users blocked from the app, no fabricated dashboard numbers, navigation to all modules
- Verified the test teardown leaves no data behind: 0 users and 0 businesses remained in the project afterward.

**Not tested / known gaps**
- Multi-business-per-user and staff role behavior (schema supports it; no UI or tests yet).
- Email-confirmation-on path of sign-up (code handles it; untested).
- DB types are hand-typed; generate them with the Supabase CLI later.

**Next steps:** Milestone 2 (operations): appointment status transitions domain + tests, services CRUD, customers CRUD, appointments, transactions, finance metrics, dashboard.

---

## 2026-11-15: Session 1 (cont.): Made repo public; removed `.env.example`

- Scanned all files and full git history for secrets before making the repo public: none found (the Supabase project URL was never committed).
- Repo visibility set to public so the portfolio link works for reviewers.
- At the owner's request, removed `.env.example`. The required variable names are now documented in README.md. Nothing else changes: `.env.local` stays git-ignored.


---

## 2026-11-22: Session 2: Milestone 2 begins (status rules, services, migration 0002)

**Problem found:** the hosted Supabase project had paused (free tier, 7 days idle); its hostname stopped resolving and the integration tests failed with `fetch failed`. Owner restored it; all 23 tests passed again. Risk for the demo: open the project at least a day before Dec 7.

**Work completed**
- `src/domain/appointments/status.ts`: transition table from ARCHITECTURE §6, idempotent same-status no-op, `completedAt` derived with the status. Full 4×4 matrix tested.
- Services CRUD: list (active first), create, edit (prefilled with exact cents), activate/deactivate. Zod `serviceSchema` (dollar text → cents, whole minutes 1–1440). Shared `FormField`, `EmptyState`, `ListSkeleton`; shadcn `table`; `centsToDollarInput()` money helper.
- `(app)/not-found.tsx` for missing/foreign records.
- Fixed: sidebar `usePathname()` outside Suspense broke the build for the first dynamic route; `Date.now()` prerender warnings from supabase-js in the session reads (now `connection()` in `createClient()`).
- Wrote migration `0002_operations_integrity.sql` (customer `archived_at`, `completed_at` check, sale/appointment customer trigger) and 3 integration tests for it. See ADR-011.

**Tests performed**
- typecheck, lint, build: pass.
- Vitest: 49 passed; the 3 new 0002 integration tests fail as expected because 0002 is not applied yet.
- Playwright `e2e/services.spec.ts`: 4/4 (desktop + mobile), no instant-navigation warnings. Full suite earlier in the session: 20 passed + the 2 not-found tests, since fixed.

**Next steps:** owner applies 0002; then customers CRUD + search, appointments, transactions.

---

## 2026-11-22: Session 2 (cont.): migration 0002 applied; customers and appointments

**Work completed**
- Owner applied 0002; its 3 integration tests pass (52/52 at that point).
- Customers: create/edit, case-insensitive search on name/email/phone (`toSearchTerm()` strips PostgREST filter syntax and wildcards before the `or()` filter), archive/unarchive with "Show archived", profile with appointment and sale history, "Book appointment" shortcut.
- Appointments: booking form (active customers and services only, verified server-side; price snapshotted from the service on the server), upcoming/past views, status buttons driven by `nextStatuses()`, compare-and-set status update via `transitionAppointment()`. Completing never records a sale.
- `src/lib/dates.ts`: display in the business timezone, date-only formatting that never shifts, `zonedLocalToUtc()` / `utcToZonedLocal()` for datetime-local input (rejects the skipped DST hour; picks the earlier instant for the repeated hour).

**Tests performed**
- typecheck, lint, build: pass.
- Vitest: 73 passed (domain, schemas, money, dates incl. DST, search sanitizer, live-DB RLS + 0002 constraints).
- Playwright full suite: 32 passed (desktop + mobile), including services, customers (search, injection attempt neutralized, archive), appointments (profile preselect, price snapshot survives a service price edit, cancel → reopen → complete, completed is final, no sale created, past view, no-show → completed correction, empty prerequisites).

**Known / not tested**
- Dev-only warning: "/dashboard: Could not validate `instant`" when the layout redirects (likely the no-business redirect test). Harmless; revisit with the dashboard rewrite.
- Business timezone is always the default (America/Los_Angeles) until Settings can edit it; other timezones are covered only by unit tests.
- No pagination: lists cap at 100–200 rows (fine for MVP volumes).

**Next steps:** transactions (record sale with optional appointment link and explicit confirmation for non-completed appointments; expenses with category; history with date filter), then finance metrics domain + dashboard.

---

## 2026-11-29: Session 3: sales, expenses, finance metrics, dashboard (Milestone 2 complete)

**Work completed**
- `src/lib/calendar.ts` (timezone-free date arithmetic) and `src/domain/finance` (summary, half-up average, zero-filled day/month trend, top services, appointment counts, range presets), tested against hand-computed fixtures.
- Sales and expenses: record sale (walk-in or linked to an appointment, amount/date prefilled from the appointment, confirmation for non-completed appointments, duplicate and mismatch errors mapped to friendly messages), record expense with category, `/finances` with date range, totals and history. Appointments list shows "Paid" and a "Record sale" link.
- Dashboard: six KPIs, date filter, revenue/expense chart with tooltip and table view, top services, recent activity. Rendered and inspected screenshots (desktop/mobile, light/dark, hover); changed mobile KPIs to two columns after review.
- Decisions: ADR-012.

**Problems found (and fixed)**
- Totals initially came from the limited list query; moved to a paged full-ledger query (the Supabase API also caps responses at 1000 rows).
- Test issues: substring matching of accessible names ("Carlos Diaz" vs "Record sale: Carlos Diaz...", "To" vs "Toggle dark mode"), reading `page.url()` before navigation finished. Range inputs renamed to "Start date"/"End date"; dashboard lists given accessible names.

**Tests performed**
- typecheck, lint, build: pass.
- Vitest: 100 passed (incl. live-DB RLS).
- Playwright: 38 passed (desktop + mobile), including the Milestone 2 core flow with hand-computed dashboard totals.

**Known gaps / not tested**
- Transactions can't be edited or deleted yet (a mistaken entry stays). Recommend delete-with-confirmation before the demo.
- Dev-only warning on `/dashboard` ("Could not validate `instant`") when the layout redirects; harmless.
- Business timezone still fixed at the default until Settings exists.

**Next steps:** Milestone 3: inactive-customer detection (Opportunities) and the pricing simulator first, then experiments and business memory. Deploy a first version to Vercel (needs owner approval) and write the seed script.

---

## 2026-12-06: Session 4: Opportunities and pricing simulator

The Dec 7 demo was cancelled, so the remaining work targets the Dec 13 submission.

**Work completed**
- `src/domain/opportunities/inactive.ts`: PRD M7 rules (completed visits only, median gap x 1.5, fallback, booked customers excluded, one per customer, last visit's price as an estimate, explanation text), with boundary tests for every rule.
- Opportunities page: overdue customers with reason, last visit, estimated booking ("estimate, not guaranteed"), and a "Book appointment" link that preselects the customer; a "How customers are flagged" panel shows the business's settings.
- `src/domain/simulation/pricing.ts`: exact BigInt math per ARCHITECTURE 6a, three scenarios, explicit undefined/any break-even states, tested against hand calculations (including rounding once at the end).
- Decision Simulator page: GET form (service prices as shortcuts, editable assumptions, validation), results table labeled Hypothetical with assumptions listed, break-even sentence. `src/lib/percent.ts` parses percents to basis points.
- Decisions: ADR-013.

**Problems found (and fixed)**
- The Supabase project paused again after 7 idle days (restored by the owner).
- Stale `tsconfig.tsbuildinfo` kept reporting BigInt errors after raising the target; deleting it fixed it.
- Zod object refinements don't run while a field is invalid, so the scenario-order error only appears once the fields are valid (test adjusted).
- Mobile results table overflowed; on phones each measure's name now sits on its own line above the four values.
- A hydration warning in screenshots came from capturing before hydration, not from the app (it disappears when waiting).

**Tests performed**
- typecheck, lint, build: pass.
- Vitest: 149 passed (incl. live-DB RLS).
- Playwright: 46/46 on desktop and mobile (3 first failed at sign-up with Supabase `over_request_rate_limit` and passed on rerun).
- Screenshots inspected: both pages, desktop/mobile, light/dark.

**Settings (same session)**
- Settings page: business name, industry, timezone (common US zones first, then every IANA zone), minimum visits and default return window for Opportunities; owner-only save with a confirmation message; account card. Opportunities links to it. ADR-014.
- Tests: schema/timezone unit tests (incl. DB limits and rejecting "+05:00"), e2e that saves, reloads, and checks the header and the Opportunities rules text.
- Supabase's sign-up rate limit failed a few e2e tests at registration again on full runs; they pass on rerun.

**Next steps:** delete-with-confirmation for transactions, seed script, then Experiments and Business Memory; Vercel deploy (owner approval). Consider raising the Auth sign-up rate limit for the dev project (owner) or reusing e2e users.

---

## 2026-12-13: Session 5: Experiments, Business Memory, release work

**Work completed**
- Experiments (PRD M9): create/edit, Draft -> Active -> Completed / Cancelled lifecycle as a pure domain function, Expected vs Actual side by side, causation disclaimer, linked decisions. ADR-015.
- Business Memory (PRD M10): decision log newest first, optional linked experiment (checked server-side and by the composite FK), edit, delete with confirmation.
- Delete with confirmation for sales and expenses (`ConfirmDelete`); phones show transaction details under the type so amounts and actions stay on screen.
- Demo seed script `npm run seed:demo` (one clearly labeled demo business, four months of made-up data, writes as the demo user under RLS).
- Security review (docs/SECURITY_REVIEW.md): `npm audit fix` (0 vulnerabilities), security headers added; open items recorded.
- Final docs: README (features, seed, AI disclosure), PRD status, TEST_REPORT, roadmap.

**Problems found (and fixed)**
- Next 16 keeps recently visited pages mounted but hidden. Name-based form IDs made a label point at the hidden page's input (a real accessibility bug); FormField now uses `useId`. E2E tests use a `field()` helper that ignores hidden copies.
- React resets a submitted form after its transition ends, which raced with typing right after a validation error in a test; the test now starts from a fresh form.
- Supabase inserts with differing keys fill missing columns with null; the seed fills defaults.
- The Next dev-tools badge covered buttons in mobile e2e; disabled with `devIndicators: false`. One mobile tap still landed on a neighboring field while the page settled; that step submits with the keyboard.

**Tests performed:** see docs/TEST_REPORT.md (Vitest 172/172; Playwright 47/50 with 3 sign-up rate-limit failures).

**Next steps (after the course):** deploy to Vercel (owner approval), CSP with nonces, Supabase CAPTCHA, staff roles with owner-only RLS, generated DB types, try it with real local businesses.

---

## 2026-12-16: Session 6: demo video

**Work completed**
- `demo/record-demo.mts` films a scripted Playwright walkthrough of the demo business, writes `demo/captions.srt` from each scene's real start time, burns the captions in with ffmpeg and checks the length with ffprobe. Output: `demo/businessos-demo.mp4` (104.8 s, 1280x720, about 3.8 MB).
- Captions were checked by eye on still frames from every section.

**Problems found:** none. Warming up each page off camera keeps dev-mode compile spinners out of the video.

**Tests performed:** the script's own ffprobe check (60-120 s) passed. No app code changed, so the unit and e2e suites were not rerun.
