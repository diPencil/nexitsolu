# Re-review fixes plan

Date: 2026-12-18. Source: docs/tasks/2026-12-18-full-rereview/
(70 findings: 1 Critical, 13 High, 43 Medium, 13 Low). Owner
approved fixing all 70, phase by phase, without breaking existing
behavior, with a joint review at the end and no commit or push
until that review.

## Standing rules for every phase

- No schema change, migration, db push, or production build run.
  Schema-adjacent items are prepared as an owner-gated plan in R3.
- No modifying or deleting pre-existing real records. Runtime
  tests use disposable marker records only and clean them up;
  temporary admin accounts are deleted after testing.
- No real email sends during tests (reserved .invalid addresses).
- English and Arabic parity for every new string, RTL correct.
- No em dash anywhere. No visual redesign; approved shapes stay.
- Each phase: runtime tests for its items, type check against the
  recorded baseline of 3 pre-existing errors with 0 new,
  verify-project.py PASS, check-ui-controls.py not worse than the
  43 total and 0 admin baseline, home page 200.
- Report per finding ID in [report.md](report.md), evidence in
  [evidence/](evidence/).

## R0 urgent: security and money correctness

- B2-01 Critical: upgrade Next.js and React out of the React2Shell
  range (CVE-2025-55182, CVE-2025-66478) to the latest patched
  compatible 15.x and 19.x exact versions through the package
  manager, restart the dev server, verify key pages.
- B2-02: middleware activity logging must never send the internal
  secret to a Host-derived origin. Fixed configured internal
  origin only.
- B2-03 plus A2-04: guest Managed IT must not squat an unverified
  email; password recovery must exist. No token table exists in
  the schema, so the design is a signed stateless reset token
  bound to the current password hash (single-use after reset,
  expiry enforced), guest accounts created non-loginable in
  PENDING_VERIFICATION status and claimed through the emailed
  link. Checkout redirect honoured after login (validated
  same-site path only); language switch on auth pages.
- B2-05: unpaid PENDING orders expire with stock restoration
  (lazy, on read and checkout, no cron exists), an open-unpaid cap
  per account, checkout rate limiting, and customer self-cancel
  of an unpaid PENDING order with restock exactly once. Paid and
  delivered orders are never expired or self-cancelled.
- B2-06: checkout idempotency and payment-reference uniqueness
  re-checked inside a serializable transaction with retry;
  references normalized. Database unique constraints stay in the
  owner-gated schema phase.
- B2-07 plus B2-08: NexBot total input character budget, lower
  per-minute limit, daily global budget with hard stop, provider
  timeout, Gemini key in a header instead of the URL, history
  roles server-validated and treated as untrusted, model name in
  configuration, malformed provider replies handled honestly.
- B2-09: shared requireUser gate failing closed when the session
  id claim is missing, applied to every owner-scoped route.

## R1 correctness (remaining High)

- A2-01 Buy Now quantity and URL price, A2-02 support reply
  conversation id, A2-03 company deep links and profile username
  check, A2-05 zero stock masking and store load failure state,
  A2-06 page metadata coverage and one domain identity,
  C2-01 subscription renewal payment recording and amount-edit
  revenue history.

## R2 product polish (Medium frontend and API)

- A2-07 to A2-31 frontend items (sitemap and robots, assets,
  broken links and dead affordances, loading and error
  boundaries, i18n leftovers, raw controls, labels, keyboard and
  focus, images, portal states, checkout and cart honesty,
  reviews, NexBot feedback, support bubble, registration values,
  form gaps, RTL physical positioning, hardcoded claims).
- B2-10 to B2-13, B2-16 to B2-21 backend items (change-password
  policy, public revenue disclosure, rate limit coverage,
  validation remainder, product stats, quotation email abuse,
  internal ingest hardening, admin GET gate and security headers,
  framer-motion dependency, build type-check and lint).

## R3 data and platform (schema-adjacent, deferred, Low)

- A2-32 to A2-36, B2-14, B2-22 to B2-29, C2-02, C2-03, C2-04,
  C2-07, C2-09, C2-10. Items that truly need a migration
  (unique constraints for payment reference and checkout key,
  token storage, Decimal money, enums, indexes, retention) are
  delivered as a written owner-gated migration plan with
  rehearsal and backup steps, not executed without approval.
