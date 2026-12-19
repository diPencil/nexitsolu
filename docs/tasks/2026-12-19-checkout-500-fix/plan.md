# Checkout Internal Server Error fix, plan

Date: 2026-12-19
Branch and HEAD at start: main, 1e127ba, working tree clean, pushed.
Servers at start: duplicate dev servers listening on 3000 and 3001
sharing one .next cache, so local route results are labelled
contaminated. No second server is started by this task.

## Problem

On production (nexitsolu.com, mobile), Place Order fails with
Internal Server Error for both cash on delivery full payment and
InstaPay deposit (product 11000 EGP, shipping 200 EGP, total
11200 EGP, deposit 3360 EGP). No real production order may be
placed by this task.

## Scope

- Diagnose the order creation code path end to end: auth gate,
  validation, shipping zone, product and stock checks, lazy unpaid
  expiry, idempotency key, transaction reference guard, open
  unpaid cap, serializable transaction, order numbering and its
  ActivityLog issuance record, stock decrement, admin
  notification, business activity log.
- Reproduce locally with disposable marker data for both payment
  methods, then clean up to zero.
- Fix the root cause in code. Non-critical side effects (lazy
  expiry, admin notification, activity log, numbering issuance
  record) must never fail an otherwise valid order.
- Validation failures stay 4xx, never a generic 500.
- No schema change, no migration, no db push, no secrets read or
  printed, no em dash in code or docs.

## Acceptance criteria

- Disposable local orders succeed for COD full and InstaPay
  deposit at 11200 EGP total.
- Stock decrements once per order.
- COD order is UNPAID with paidAmount 0. InstaPay deposit order
  is PENDING_VERIFICATION with paidAmount 0 until admin verify,
  so collected revenue excludes both.
- Cleanup leaves zero marker rows.
- TypeScript reports exactly the 1 baseline error (profile
  TS2367). verify-project.py passes.
- Checkout and store routes return 200 on the existing local
  port, labelled contaminated while duplicate servers run.
- Local commit only. The owner pushes and deploys production;
  the exact step is reported.
