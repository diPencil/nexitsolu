# Dashboard Phase 1 Plan: Money and Status Integrity

Owner instruction: fix the remaining Phase 1 problems, do not break
anything, joint review at the end, no commit and no push.

## Owner defaults applied (pending joint review)

1. Revenue is COLLECTED only: paidAmount on non-cancelled orders, plus
   PAID invoice amounts, plus subscription amounts, each labeled.
   Refinement recorded for review: a PAID invoice linked to an order is
   not added again, because the order paidAmount already counts that
   money. Booked gross (including unpaid) is reported separately.
   Product revenue is aligned to collected, in proportion to the
   paidAmount of each delivered order.
2. PAID and CANCELLED invoices and APPROVED quotations are locked for
   edit and delete, with a clear message. Correction is a new document.
3. Currency labels stay EGP only. No currency column (Phase 4).
4. No hard delete with history. Phase 0 guards stand.

## Scope

Server-recomputed invoice and quotation totals from line items,
negative or inconsistent money rejected, quotation PATCH mass
assignment killed with an allowlist, paid or approved documents
locked, invoice PDF amount due verified (fixed in Phase 0). Status
allowlists and transition tables per entity in
lib/shared/status-transitions.ts, enforced server-side, terminal
states locked, side effects once inside transactions (restock on
order cancel, closedAt on ticket close, one notification), illegal
jumps return 409. Cash on delivery stores paidAmount 0 until delivery,
then the full total. Purchase payment correction and stock
transitions. Revenue definition in the stats route with EN and AR
labels. Paid amount zero or missing never displays as the full total.
Order status UI offers only legal next statuses. Existing data gets a
read-only aggregate report, counts only, no record correction.

## Hard limits

No schema, migration, db push, or build run. No modifying or deleting
pre-existing records. Runtime tests use disposable marker records
only, cleaned up after, temporary admin deleted after. No secrets in
chat, logs, or evidence. No real SMTP sends. No em dash. New strings
in both locales, RTL safe, no visual redesign.

## Verification

Runtime tests: tampered totals corrected by the server, negative
money rejected, paid invoice edit and delete 409, approved quotation
locked, illegal transitions 409 including terminal states, cancel
restocks exactly once even when repeated, COD paidAmount honest,
revenue fixture hand-computed match, mass assignment fields ignored.
Static: tsc same 3 baseline errors and 0 new, verify-project PASS
0/0, check-ui-controls at most 181, em dash grep on changed files 0,
home 200.
