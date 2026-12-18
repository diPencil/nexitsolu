# Dashboard Phase 3 report: validation, scale, safety nets

Date: 2026-12-18. Status: implemented and runtime tested, left
uncommitted for joint owner review. No commit, no push, no build
run, no schema change, no migration, no db push, no real email.

## What changed

### Validation and mass assignment (R-15, B-24, A-31, B-21)
- New `lib/shared/validation.ts`: zod helpers with one error
  contract, 400 `{ error, fields }`. Malformed JSON and non-object
  bodies are 400, never 500. Unknown keys are stripped by every
  schema, so a sent field outside the allowlist cannot reach
  Prisma. That is the mass-assignment kill switch.
- Zod schemas on admin mutation routes: customers create/update,
  orders, invoices, quotations, both conversions, purchases,
  suppliers, subscriptions, internal expenses, contact, managed
  IT, tech support, quotation requests, reviews, categories,
  shipping, subscription plans/services, notifications, admin
  message reply/close, invoice/quotation send, products create
  and update. Invalid PDF language is now 400.
- Public forms: register, corporate register, contact, quotation
  request, checkout order, managed IT, tech support, AI chat.
  Duplicate email/username on register is JSON 409. Password
  minimum 8 enforced server-side and hinted in the UI EN/AR.
- Public form UIs show the server message in the current language
  through `lib/shared/public-form-error.ts`, including 429 text.

### Pagination and search (A-04, A-26, B-08, B-14, C-09)
- New `lib/shared/pagination.ts`. With `?page=N` the response is
  `{ items, total, page, pageSize, totalPages, summary? }`,
  default page size 20, max 100, `search`/`q` capped at 100
  chars, malformed page values are 400 with fields. Without
  `page` the legacy bare array is returned, bounded at 500 rows,
  so existing pickers keep working. `summary` carries whole-list
  counts and totals so cards and tabs stay honest with one page
  loaded.
- Backend pagination/search/summary on customers, orders,
  invoices, quotations, purchases, suppliers, subscriptions
  (effective-status tabs), internal expenses, contact messages,
  managed IT, tech support, quotation requests, reviews,
  products, categories, shipping, subscription plans/services,
  notifications, message conversations and threads, activity
  logs aliases.
- Frontend wiring with shared `AdminPagination` (existing Button,
  EN/AR) on customers, companies, orders (new search box),
  invoices, quotations, quotation requests, products, purchases,
  suppliers, subscriptions, contact messages, managed IT, tech
  support, internal expenses, reviews, subscription plans and
  services. Search and filters reset to page 1, debounced.
  Messages sidebar uses server search with the first 50
  conversations and no pager by design; searching reaches older
  conversations. Customers pagination closes the B-08 partial.

### Unique server numbering (C-04)
- New `lib/shared/numbering.ts` for orders, tickets, invoices,
  quotations. Next number is max sequence in the live table and
  in activity-log issuance records, plus one, issued inside the
  same transaction as the document. Existing unique constraints
  are the concurrency backstop and callers retry on collision.
  Manual invoice/quotation numbers are checked against prior
  issuance and recorded, so a deleted manual number cannot be
  reissued. Invoice and quotation number fields in the UI are
  now optional; blank means the server issues the next number.
- Honest limits: numbers deleted before Phase 3 left no issuance
  record and cannot be recovered without the Phase 4 sequence
  table. The lookup reads matching number strings, which is fine
  at current scale; the sequence table is the long-term answer.

### Rate limiting (R-12)
- New `lib/shared/rate-limit.ts`, in-memory fixed windows:
  login failures 10 per identifier and IP per 15 minutes
  (failure-only counting, cleared on success, EN/AR login UI
  message), public forms 10 per IP per 10 minutes, register 10
  per IP per hour, AI chat 30 per IP per minute. 429 body is
  `{ error, errorAr, retryAfter }` with a Retry-After header.
- Honest limits: single process only, resets on restart, not
  shared between instances. Client IP is the first
  x-forwarded-for value, else x-real-ip; behind the production
  proxy the header is proxy-set, and login keys also include the
  identifier. A shared store is a Phase 4 or infrastructure
  decision.

### Shared requireAdmin and activity logging (B-15, C-21)
- New `lib/shared/require-admin.ts` used across admin routes and
  admin product mutations: no session 401, signed-in non-admin
  403, session without id 401. Middleware gate and the public
  GET shipping exception are unchanged.
- Activity logging completed for money, status, delete, and
  conversion actions, including subscriptions, contact, managed
  IT, tech support, reviews, categories, shipping, plans,
  services, and user update/password reset by field name only.
  No passwords, tokens, or transaction references are logged.

### Top customers and build safety
- Top-customer ranking excludes cancelled orders and reports
  collected totals.
- Build script safety: `prisma db push --accept-data-loss` was
  removed from `package.json`. Build is now
  `prisma generate && next build` and no longer touches the
  database. The build was not run. Migrations, SQLite remnants,
  Decimal money, enums, and indexes remain Phase 4, owner-gated
  per step with ERD updates.

## Verification (executed, not inspected)
- Runtime: 50/50 checks passed against localhost:3000 with
  disposable `phase3-test-<timestamp>` records. Covered
  unauthenticated 401 sampling, customer 403, public shipping
  200, pagination page 1/2/3 with total and disjoint pages,
  search, malformed page and JSON 400 with fields, invalid
  payloads on admin and public routes, mass assignment ignored
  on register, contact, checkout, and invoice amount, rapid
  parallel invoice and quotation numbering, delete then create
  with no number reuse, manual reused number 409, checkout and
  ticket numbering, subscription patch without serviceKey,
  top customers excluding a cancelled-only fixture, activity
  rows for invoice, order status, and subscription actions with
  no password leak, rate-limit 429 on test identities for public
  forms, AI chat, register, and login failures with a
  nonexistent test email, and home 200.
- Cleanup verified: marker users, orders, products, activity,
  and issuance rows all 0 after the run; temporary admin and
  customers deleted. Test issuance rows are removed by cleanup,
  so test numbers can be reissued by later test runs; real
  issuance rows are never deleted by the application.
- Direct database access from a new script failed because the
  credentials in `.env` are stale for new connections while the
  running dev server pool works. Fixtures therefore went through
  a temporary localhost-only, token-guarded harness route that
  was deleted immediately after each run and is not in the tree.
  The owner should check the local database credentials; no
  secret values were read or printed.
- Static: tsc exactly 3 baseline errors and 0 new,
  verify-project PASS, check-ui-controls 179 unchanged, em dash
  scan 0 on changed files, sampled pages 200. Evidence in
  `evidence/`.

## IDs
- Fixed or substantially addressed: A-04, A-26, A-31, B-08,
  B-14, B-15, B-21, B-24, C-04, C-09 pagination side, C-21,
  R-12 mitigated, R-15 mitigated for admin and touched public
  routes.
- Partial, with reasons: C-05/R-13 build no longer touches the
  DB, migrations and SQLite remnants remain Phase 4; rate
  limiting is in-memory single-instance; numbering issuance via
  the activity log until the Phase 4 sequence table, and
  pre-Phase-3 deleted numbers are unrecoverable; picker lists
  are bounded at 500 rather than fully paginated in the UI;
  messages sidebar has search plus first 50, no pager; purchases
  detail modal lists the current page while its totals are
  whole-ledger from the server summary.
- Deferred: schema and migrations, Decimal money and currency,
  status enums, indexes, shared rate-limit store, sequence
  table, soft delete and retention decisions, subscription
  billing automation, SMTP provider decision, untouched customer
  routes such as profile, favorites, and wishlist validation,
  Gemini key placement. Phase 3 rows outside this task scope
  such as hover-only actions, modal semantics, and chat presence
  were not touched.
