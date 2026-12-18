# Dashboard Phase 3 Plan: Validation, Scale, Safety Nets

Status: in progress. Owner instruction: fix the remaining problems
phase by phase, do not break anything, joint review at the end, no
commit and no push until that review. Schema changes need explicit
owner approval, so this phase changes no schema and runs no
migration, no db push, and no build.

## Scope (Phase 3 rows of the solutions report, as assigned)

1. Zod schemas on every admin mutation route (zod is already
   installed), plus the public forms touched by this phase:
   register, corporate register, contact, quotation request,
   checkout order, managed IT, and AI chat input. Unknown fields
   are stripped by the schemas, which kills the remaining mass
   assignment surface. Invalid payloads return 400 with per-field
   errors, never 500.
2. Server pagination and search on admin lists, frontend and
   backend updated together. Contract: a request with `page`
   (and optional `pageSize`, default 20, max 100, and `search`)
   returns `{ items, total, page, pageSize, totalPages }`, plus a
   `summary` object where the page shows whole-list counts or
   totals, computed on the server over the full filtered set.
   A request without `page` keeps the legacy bare-array shape
   (bounded, search still applies) so pickers and other existing
   callers do not break. Customers list pagination closes the
   B-08 partial.
3. Unique server numbering for orders, tickets, invoices, and
   quotations without a schema change: sequential numbers issued
   inside the creating transaction, recorded in the existing
   activity log, with collision retry on the existing unique
   constraints. A deleted document number is not reused because
   the issuance record survives the delete. Invoice and quotation
   numbers become optional in the admin forms: blank means the
   server issues the next number, a supplied number is validated
   for uniqueness and against prior issuance.
4. Rate limiting (in-memory, documented limits) on login, public
   forms, register, and AI chat, returning 429 with a clear
   English and Arabic message.
5. Shared `requireAdmin` consolidation across admin routes
   (401 unauthenticated, 403 non-admin). The middleware gate and
   its public GET shipping exception stay as they are.
6. Activity logging for money, status, delete, and conversion
   actions that were missing it, with no sensitive data.
7. Top-customer ranking excludes cancelled orders.
8. Remaining malformed-input paths return 400.
9. Build-script safety (code only): remove
   `prisma db push --accept-data-loss` from the build script so a
   build no longer touches the database. The build itself is not
   run in this phase. Migrations remain the Phase 4 owner-gated
   plan.

## Hard limits

- No schema, migration, db push, or build run.
- No pre-existing record modified or deleted. Runtime tests use
  disposable `phase3-test-<timestamp>` records and clean them up;
  the temporary admin is deleted.
- No secrets read or printed, no real SMTP send.
- Rate-limit tests use test-only identifiers and forwarded-for
  values so the owner is never locked out, and never hammer a
  real account login.
- No em dash anywhere. New UI strings are English and Arabic.
- No redesign: pagination controls reuse the existing button
  styling and sit under the existing lists.

## Verification

Runtime tests against the running dev server and local database:
invalid payloads 400 with field errors, mass assignment ignored,
pagination page 1, page 2, total, and search correct, numbering
unique across rapid creates and not reused after delete, rate
limit 429 after the threshold on a test identity, requireAdmin
401 and 403 on sampled admin routes with public shipping still
200, activity rows created for money and status actions, top
customers exclude a cancelled-only fixture. Static: TypeScript
at the 3 baseline errors with 0 new, verify-project PASS,
check-ui-controls at or below 179, em dash scan 0, home 200.
