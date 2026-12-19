# Checkout collation fix report

## Root cause, proven from the production log

The 2d10a8d deployment surfaced the real error at 13:39:

    [orders] create failed: Illegal mix of collations
    (utf8mb4_unicode_ci,IMPLICIT) and (utf8mb4_bin,NONE)
    for operation 'like'

Two LIKE queries sat on the checkout path before an order could
exist: the idempotency check (notes contains the checkout-key
marker) and numbering (orderNumber startsWith the prefix). The
first one reached failed the request. The earlier ActivityLog
ledger theory was wrong; the ledger hardening in 2d10a8d stays
because it is still correct defence, but it was not this bug.

The bootstrap line in the same log is harmless and intended:
BOOTSTRAP_ADMIN_PASSWORD is not set, so no default admin is
created or reset. That is the secure state; leave it unset.

## Fix

- lib/db/prisma.ts pins collation=utf8mb4_unicode_ci on the
  connection URL, matching the schema columns, so ordinary
  search contains queries across admin and store also stop
  depending on the hosting default.
- lib/shared/marker-search.ts (new): marker membership in notes
  is searched with CAST(notes AS BINARY) LIKE CAST(? AS BINARY)
  and escaped wildcards. Byte comparison cannot clash on
  collation, and escaping fixes the old contains behaviour
  where underscores in payment markers matched any character.
- Checkout idempotency, admin payment filters and count, the
  payment verify or reject race guard, invoice double-billing
  guard, quotation-request conversion guard and detail, and
  quotation to invoice conversion guards all use it.
- lib/shared/numbering.ts: greatest live number for order,
  ticket, invoice, and quotation is a binary half-open range
  scan [prefix-, prefix.) instead of startsWith LIKE.
- Shipping zone references parse the stored zone list and match
  exactly without a LIKE prefilter.
- Remaining contains uses are user search boxes only; they rely
  on the pinned connection collation.
- No schema change, migration, or payment semantics change.

## Verification

Disposable marker data on the local duplicate-server port 3001
(contaminated cache, labelled as such), 13 of 13 pass; see
evidence/collation-tests.txt. The simulation reproduces error
1267 with explicit unicode_ci versus bin LIKE and proves the
CAST binary forms. COD full and InstaPay deposit orders return
200 with correct totals, payment states, stock, and revenue
exclusion; a repeated checkout key replays the same order.
Cleanup zero. TypeScript exactly 1 baseline error.
verify-project PASS.

Production is not verified until the owner pushes, redeploys
on Hostinger, restarts the Node app, and places one test order.
