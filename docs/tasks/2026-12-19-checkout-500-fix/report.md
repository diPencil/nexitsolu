# Checkout Internal Server Error fix, report

Date: 2026-12-19. Base: main at 1e127ba, clean and pushed.
Local servers: duplicate dev servers on 3000 and 3001 sharing one
.next cache, so local route evidence is labelled contaminated.
No production order was placed. No schema change, migration, or
db push was run. No secret was read or printed.

## Diagnosis

Local reproduction with disposable marker data (11000 EGP product,
200 EGP shipping zone, 11200 EGP total) succeeded for both COD
full and InstaPay deposit before any change, 9 of 9 checks, with
cleanup to zero. The local database columns for Order,
ActivityLog, Product, ShippingZone, and Notification match
prisma/schema.prisma, and production shipping zones read back
correctly, so the production failure is specific to order
creation, not to catalogue or zone reads.

The order path was traced end to end. Admin notification and the
business activity log were already best effort. The fatal
dependencies inside the order transaction were the stock
decrement, the open-unpaid count, the order insert, and order
numbering. Numbering reads and writes its issuance ledger in
ActivityLog inside the same transaction, and it was the only
ActivityLog user in the project that could fail a customer flow:
every other activity write goes through recordActivity, which
never throws. If the production ActivityLog table is missing or
drifted from prisma/schema.prisma (Prisma P2021 or P2022), every
checkout fails with 500 for every payment method while the rest
of the site keeps working, which matches the production report.
Lazy unpaid expiry before checkout could also fail the request
if one stale order could not be cancelled. Numbering also ran
parallel queries on one interactive transaction client, which
can stall on a small shared-hosting connection pool.

This production root cause is inferred from code and the local
reproduction, not proven against the production database, which
this task could not inspect. The fix therefore also makes any
remaining production failure diagnosable: the order route logs
the Prisma error code and returns it in the error body.

## Fix

- lib/shared/numbering.ts: the ActivityLog issuance ledger is
  fail-safe for missing-table or missing-column drift (P2021,
  P2022). Numbering falls back to the greatest live number plus
  the existence walk, and the unique constraint on the document
  number stays the concurrency backstop. Other database errors
  still throw. In-transaction queries are sequential, never
  parallel. This also protects ticket, invoice, and quotation
  numbering.
- lib/shared/order-stock.ts: one stale order that fails expiry
  is logged and skipped instead of failing the sweep.
- app/api/orders/route.ts: lazy expiry is best effort at both
  call sites, post-commit notification and activity log are
  guarded, a transaction timeout (P2028) retries once with the
  idempotency checks rerun, known data conflicts (P2002, P2003,
  P2025) return 409 instead of 500, and failures log and return
  the Prisma code. Validation failures were already 400 and are
  now covered by tests.

No payment semantics changed: COD is created UNPAID with
paidAmount 0, InstaPay deposit is PENDING_VERIFICATION with
paidAmount 0 until an admin verifies, so collected revenue
excludes both.

## Verification

Evidence: evidence/checkout-tests.log.

- Disposable orders after the fix: 12 of 12 checks pass (COD
  full, InstaPay deposit, payment states, stock 5 to 3, revenue
  exclusion, three validation cases returning 400, cleanup
  zero) on port 3000, contaminated by the duplicate servers.
- Numbering fake-transaction tests: 6 of 6 pass, including a
  missing ActivityLog table still issuing the correct next
  number and a non-schema error still throwing.
- A read-only probe proved a Prisma MySQL transaction survives
  a missing-table statement error, so catching it inside the
  transaction is safe.
- Routes /store/ and /store/checkout/ return 200 on port 3000,
  contaminated.
- TypeScript: exactly the 1 baseline error (profile TS2367).
- verify-project.py: PASS, 0 failures, 0 warnings.

Not verified: production behaviour, a clean single-server local
run, and whether the production ActivityLog table actually
drifted. If checkout still fails after deploy, the server log
line "[orders] create failed:" now carries the Prisma code, and
the response body carries the same code.

## Deploy (owner)

The fix is committed locally only; the feliz account cannot
push. Owner steps: push main from the owner Windows account,
deploy to production by the usual Hostinger flow (build runs
prisma generate and next build, it does not touch the
database), restart the Node app, then place one test order. If
it still returns 500, read the "[orders] create failed:" log
line and compare the live tables with prisma/schema.prisma
(SHOW TABLES and SHOW COLUMNS for Order and ActivityLog in
phpMyAdmin) before any database change, which stays
owner-gated.
