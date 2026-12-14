# BusinessOS: Test Report

Run on 2026-12-13 (final submission), Windows 11, Node 26, against the hosted Supabase dev project.

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass |
| Production build | `npm run build` | Pass |
| Unit + integration (Vitest) | `npm test` | **172 / 172 passed** (20 files), including live-database isolation tests |
| End-to-end (Playwright) | `npm run test:e2e` | **47 / 50 passed** in the final full run; the other 3 (mobile settings and simulator) failed at account sign-up with Supabase's `over_request_rate_limit`, not in the app. Each of them passed earlier the same day, and they last passed in full on 2026-12-06. |
| Dependencies | `npm audit` | 0 vulnerabilities |

## What the tests cover

- **Business rules (pure functions):** appointment status changes; finance metrics against hand-calculated totals; date ranges and DST; overdue-customer detection boundaries; pricing simulator math (exact cents, rounding once, break-even); experiment lifecycle (allowed status changes, dates filled in, outcome required to complete).
- **Validation:** every form schema, including limits that match the database checks.
- **Data isolation (live database):** two real accounts; one business cannot read, insert, update, delete or move the other's rows on any table; cross-business links (customers on appointments, experiments on decisions) are rejected by composite foreign keys; duplicate sales and mismatched customers are rejected.
- **Browser flows, desktop and mobile:** sign-up and onboarding; services; customers; booking and completing appointments; sales, expenses and totals; delete with confirmation; dashboard against hand-calculated totals; opportunities; the simulator; settings; creating, starting and completing an experiment; logging, editing and deleting decisions.

## Known gaps

- Not deployed, so nothing has been tested in production.
- The full e2e suite creates about 50 accounts per run and often hits Supabase's sign-up rate limit; rerun failed tests with `npx playwright test --last-failed` after a few minutes.
- No load testing; no automated accessibility audit (accessibility is covered by role/label-based tests and manual screenshot review).
