# BusinessOS: Security Review

Date: 2026-12-13 (Milestone 4). Scope: the whole repository at submission: app code, database migrations 0001-0002, tests, scripts and configuration. The review was done by Claude Code (an AI coding agent) at the owner's direction, using the checks listed below. It is not a professional penetration test.

## Summary

No known vulnerabilities remain open. Two issues were fixed during the review: dependency advisories and missing HTTP security headers. Three items are accepted for now and listed under "Open items".

## What was checked

| Area | Check | Result |
|---|---|---|
| Tenant isolation | RLS on all 8 tables; policies use `is_business_member(business_id)` for select/insert/update/delete with `WITH CHECK` | Pass. Integration tests sign in as two real users and confirm one business cannot read, insert into, update, delete or move rows of the other, including experiments and decisions. |
| Cross-tenant links | Composite foreign keys `(id, business_id)` on appointments, sales and decisions | Pass. Tests confirm linking another business's customer to an appointment, or another business's experiment to a decision, fails with `23503`. |
| Server authorization | Every server action that touches business data calls `requireBusiness()` and derives the business ID from the session | Pass. All 19 data actions checked (`createBusiness` uses the signed-in user, since there is no business yet; the 3 auth actions only sign in, up and out). IDs that come from the client (bound args, hidden inputs, URLs) are validated as UUIDs and always filtered by the session's business. |
| Owner-only settings | `updateBusinessSettingsAction` rejects non-owners | Pass (server action). See open item 2. |
| Input validation | Zod schemas on every form and query parameter; length limits match DB checks | Pass. Unit tests cover the limits. |
| Error messages | No stack traces, SQL or Supabase messages reach the browser | Pass. Data functions log only the error code and throw a generic message. Sign-in uses one message for wrong password and unknown email. |
| Secrets | No keys in tracked files; `.env.local` git-ignored; service-role key never `NEXT_PUBLIC_` | Pass. Scan of all tracked files found no keys (one lockfile integrity hash matched the pattern; not a secret). The service-role key is used only by the integration tests, the e2e teardown and the demo seed script, never by the app. |
| Raw HTML / SQL | `dangerouslySetInnerHTML`, string-built SQL | Pass. The only inline HTML is the constant theme script in `layout.tsx`. No SQL is built from input; search terms go through `src/lib/search.ts`. |
| Destructive actions | Confirmation before delete | Pass. Sales, expenses and decisions use a two-step delete. Services and customers are deactivated/archived instead of deleted, so history is kept. |
| Dependencies | `npm audit` | **Fixed.** 2 advisories (critical `cross-spawn`, moderate `minimatch`, both in build tooling) fixed with `npm audit fix`; now 0 vulnerabilities. |
| HTTP headers | Clickjacking and MIME sniffing protection | **Fixed.** Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` and `Permissions-Policy` in `next.config.ts`. |
| Customer contact | Nothing contacts customers automatically | Pass. Opportunities only links to the booking form. |

## Open items (accepted for the MVP)

1. **No Content-Security-Policy.** The inline theme script and Next's runtime would need nonces. Plan: add a nonce-based CSP before a public launch.
2. **RLS lets any member update the business row.** Today every member is the owner (there is no staff invite flow), so the server-side owner check is enough. If staff accounts are added, tighten `businesses_update` to owners in a new migration (ADR-014).
3. **Sign-up has no app-level rate limit or CAPTCHA.** Supabase Auth's own rate limits apply (the e2e suite regularly hits them). Plan: enable Supabase CAPTCHA before a public launch.

## Not covered

- No deployed environment exists yet, so production configuration (HTTPS, Vercel and Supabase settings) was not reviewed.
- No automated scanning beyond `npm audit` and the tests above.
