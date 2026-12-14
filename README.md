# BusinessOS

**Manage smarter. Grow faster.**

Business management and growth intelligence for small appointment-based service businesses. TCSS 490 Artifact 5 (Moonshot) project and the foundation of a real SaaS product.

> **Status (Dec 13, 2026):** MVP feature-complete and tested locally; not deployed yet. See [CLAUDE.md](CLAUDE.md#current-status-update-every-session) for the exact status of each area and [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for test results.

## What it does

**Manage**
- Services with prices and durations; customers with search, notes and archiving
- Appointments in the business's timezone (DST-safe), with scheduled / completed / cancelled / no-show status
- Sales (optionally linked to an appointment, one sale per appointment) and expenses by category, with delete-with-confirmation
- Dashboard: revenue, expenses, estimated operating surplus (not accounting net profit), appointment counts, revenue/expense chart with a table view, top services, recent activity

**Grow**
- **Opportunities:** repeat customers who are overdue compared with their own visit pattern, each with a plain-language reason and an estimated booking value (an estimate, not guaranteed)
- **Decision Simulator:** what a price change could do to revenue and contribution under pessimistic, expected and optimistic demand, with a break-even point (hypothetical)
- **Experiments:** plan a change, record what you expect, then compare it with what happened (a before/after change does not prove cause)
- **Business Memory:** a log of decisions, why they were made, what was expected and what was observed, optionally linked to an experiment
- **Settings:** business profile, timezone, and the Opportunities thresholds (owner only)

Every number comes from tested, deterministic code. Nothing contacts customers automatically.

## Getting started

Requires Node 20.19+ (developed on Node 26) and npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

## Environment variables

Create `.env.local` in the repo root (it is git-ignored; never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=         # Supabase Project Settings > Data API > Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=    # Project Settings > API Keys > Publishable key (safe for the browser)
SUPABASE_SERVICE_ROLE_KEY=        # Project Settings > API Keys > Secret key. SERVER-ONLY, bypasses security
```

The service-role key is used only by the integration tests, the e2e teardown and the demo seed script (to create and delete throwaway test users). The app itself never reads it. Without these variables the app will not start, the isolation tests skip, and the auth e2e tests cannot run.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Run / build / serve |
| `npm run lint` · `npm run typecheck` | Static checks |
| `npm test` | Vitest unit/integration tests |
| `npm run test:e2e` | Playwright end-to-end tests, desktop and mobile (run `npx playwright install chromium` once) |
| `npm run seed:demo` | Create (or rebuild) the demo account and business with about four months of made-up data; prints the sign-in details. Set `DEMO_PASSWORD` to choose the password |

## Database

Apply `supabase/migrations/0001_initial_schema.sql` and then `0002_operations_integrity.sql` in the Supabase SQL editor, in order. Never edit a migration that has been applied; add a new one.

## Documentation

[PRD](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md) · [Dev log](docs/DEVLOG.md) · [Test report](docs/TEST_REPORT.md) · [Security review](docs/SECURITY_REVIEW.md)

## How this was built (AI disclosure)

Most of the code and docs were written by Claude Code (an AI coding agent) working from my product spec, architecture, roadmap and working rules (CLAUDE.md), with me directing each session, reviewing the results and making the product and security decisions. Commits written with Claude carry a `Co-Authored-By: Claude` line.

- **What was asked for:** each feature as a small, tested increment against written rules (money in cents, business logic in pure functions, authorization on the server and in the database).
- **What was wrong along the way, and fixed:** dashboard totals first summed only the latest rows; a mobile results table overflowed; a form label pointed at a hidden copy of a form; e2e tests raced React's form reset. The DEVLOG records each one.
- **How it was checked:** unit tests against hand-calculated numbers, live-database isolation tests with two real accounts, browser tests on desktop and mobile, screenshots reviewed by eye, and a security review.
- **What is still unverified:** the app has not been deployed, so nothing has been tested in production; nobody outside the project has used it yet; and the security review was not a professional penetration test.
