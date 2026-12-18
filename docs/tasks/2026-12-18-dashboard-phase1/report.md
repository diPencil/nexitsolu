# Dashboard Phase 1 Report: Money and Status Integrity

Status: implemented and runtime-verified on the local database.
Left uncommitted for joint owner review. No schema change, no
migration, no redesign, no pre-existing record modified or deleted.

## Owner defaults applied (pending joint review)

Revenue is COLLECTED only, each source labeled in the stats API and
on the dashboard card: paidAmount on non-cancelled orders, plus PAID
invoice amounts, plus subscription amounts. One refinement to review:
a PAID invoice linked to an order is not added on top of the order
paidAmount, because that would count the same money twice. Booked
gross including unpaid is reported separately as bookedGross and is
never mixed into revenue. Product revenue is collected revenue from
delivered orders, in proportion to each order paidAmount. PAID and
CANCELLED invoices and APPROVED quotations are locked for edit and
delete with a clear message; correction is a new document. Currency
labels are EGP only. Phase 0 delete guards stand.

Revenue numbers on the current local database change because the
definition changed, not because data changed. Before, old gross
order-total definition: 0 EGP (there are no orders). After, collected
definition: 181548 EGP (orders 0, paid invoices 153548, subscriptions
28000). Booked gross: 184448 EGP. See evidence/data-report.txt.

## Per-finding status (Phase 1 rows of the solutions report)

| ID | Status | What changed |
| --- | --- | --- |
| A-01, C-02 | Deferred | QuotationRequest lead surface is a Phase 2 workflow item; no admin surface was added in Phase 1. |
| A-05 | Partial | Raw controls and labels are Phase 5 debt; check-ui-controls unchanged at 181. Revenue part of the row is done under A-18. |
| A-12 | Partial | EGP labels are now explicit collected EGP in EN and AR for revenue; raw status codes in Arabic UI remain Phase 5 i18n debt. |
| A-18, B-13, C-03, C-24 | Fixed | Stats revenue is collected only with labeled parts and separate bookedGross; dashboard card label and breakdown updated EN and AR. Top-customer ranking still counts orders including cancelled (response shape kept, noted for Phase 3). |
| A-24 | Fixed | Order detail paid amount shows paidAmount or 0, never the full total fallback. |
| A-25, B-02, C-13 | Fixed | Order transition table enforced server-side, terminal DELIVERED and CANCELLED locked, illegal jumps 409, UI offers only legal next statuses, cancel restocks exactly once, one notification, all in one transaction. |
| A-33, A-48, A-60 | Partial | Product revenue aligned to collected; deeper analytics and detail-modal counts are unchanged. |
| A-35, B-03, C-07 | Fixed | Invoice and quotation totals recomputed server-side from line items; sent amount and subtotal ignored; negative price, quantity, discount, and tax over 100 rejected; discount over subtotal plus tax rejected. Float money remains Phase 4. |
| A-36 | Fixed | PAID and CANCELLED invoices and APPROVED quotations return 409 on edit and delete with a create-a-new-document message. |
| A-37 | Partial | Document numbers are still client-generated and unique-checked with 409 on collision; server sequential numbering is Phase 3. Numbers can no longer be changed through PATCH. |
| A-40, A-41, C-10 | Deferred | Quotation expiry handling, list search and totals, and the conversion chain are Phase 2. |
| A-44 | Partial | Review status allowlist and transitions enforced; search, sort, and pagination are Phase 3. |
| A-52, A-53, B-12, C-11 | Fixed (safe part) | Subscription amount, duration, and type validated; status allowlist; reactivating an ENDED subscription requires a positive duration and sets a new start and end date, otherwise 409. Expiry automation and billing lifecycle remain Phase 2. |
| A-56 | Partial | Contact message transitions enforced and REPLIED is terminal; a reply action is Phase 2. |
| A-58 | Partial | Purchase and stock integrity done under A-59; supplier form and search gaps unchanged. |
| A-59, C-14, C-27 | Fixed (safe part) | PAID with zero paid or overpaid purchases rejected; new purchase PATCH records later payments with recomputed remaining and completes pending purchases adding stock exactly once; COMPLETED is terminal. Stock movement ledger needs schema, Phase 4. |
| B-05 | Fixed | Quotation PATCH is an allowlist; userId, quotationNo, createdAt, and other sent fields never reach Prisma. Invoice PATCH is allowlisted the same way. |
| B-09 | Fixed | Quotation send only from PENDING or SENT, decided quotations return 409 and are never reset to SENT. Cancelled invoice send returns 409. No SMTP was sent in tests. |
| B-10 | Fixed (send routes) | User and document text is HTML-escaped in invoice and quotation send emails. |
| B-20 | Fixed | Conversation close records closedAt, repeat close is idempotent with the same closedAt, admin reply to a CLOSED conversation returns 409. |
| B-25 | Partial | Invoice PDF amount due verified still correct from Phase 0 (200 in runtime tests, values proven in Phase 0); email totals use the same stored server totals. |
| C-06 | Fixed (admin routes) | One shared status allowlist and transition table per entity in lib/shared/status-transitions.ts, enforced in order, invoice, quotation, subscription, purchase, review, contact, tech-support, managed-IT, and conversation routes. Status columns stay strings until Phase 4. |
| C-16 | Deferred | Unique constraints and SKU need schema work, Phase 4. |
| C-25 | Partial | EGP is the explicit label everywhere revenue is shown; a currency column is Phase 4. |
| COD paidAmount (C-12 part) | Fixed | Cash on delivery stores paidAmount 0 at order time and the full total only when the order is DELIVERED. Checkout success screen says Due on Delivery for COD. The dual checkout path itself is Phase 2. |

## Files changed (25 code and locale files, plus docs)

New: lib/shared/status-transitions.ts, lib/shared/document-totals.ts.
Backend: admin invoices, quotations, orders, stats, subscriptions,
purchases, reviews/[id], contact-messages, tech-support, managed-it,
messages/[id], messages/[id]/close, invoices/send, quotations/send,
public orders, products, products/[id].
Frontend: admin dashboard, admin orders, admin products, store
checkout, locales/en.json and locales/ar.json (new admin.phase1 keys,
identical key sets).
Docs: this task folder and the docs/workflow.md delivery record.

## Verification evidence

See evidence/runtime-tests.txt, evidence/data-report.txt, and
evidence/static-checks.txt. Summary: runtime tests 61 pass, 0 fail,
on disposable phase1-test marker records against the local database,
cleaned up after (marker users remaining 0, marker products
remaining 0, temporary admin deleted). Covered: tampered invoice and
quotation totals corrected by the server, negative and inconsistent
money 400, paid invoice edit, delete, and terminal exit 409, approved
quotation edit, delete, send, and terminal exit 409, mass assignment
fields ignored, illegal order jump 409, same-status repeat with no
duplicate notification, cancel restocks exactly once even when
repeated, COD paidAmount 0 before delivery and full after, delivered
and cancelled terminal exits 409, subscription negative money and
duration 400, reactivation without duration 409 and with duration
sets a future end date, revenue fixture delta hand-computed at
1550 EGP (250 paid invoice plus 1000 subscription plus 300 COD
delivered, pending 500 invoice excluded), purchase PAID zero and
overpaid 400, pending purchase stock, complete adds stock once,
pay-later partial remaining, contact, tech-support, managed-IT, and
review transitions, conversation closedAt idempotent and reply to
closed 409, invoice PDF 200.

Static checks on Windows: TypeScript same 3 baseline errors, 0 new;
verify-project PASS 0 failures, 0 warnings; UI controls unchanged at
181; no em dash character in changed files; home 200; dev server
left running; no commit and no push.

Existing inconsistent data found read-only and left untouched: one
purchase marked PAID with amountPaid above its total and remaining
above 0. Everything else checked was consistent. See the data
report.

## Owner review points

1. Revenue now means collected money. On the current local data the
   card moves from 0 to 181548 EGP because paid invoices and
   subscriptions now count and unpaid orders no longer do. Confirm
   the linked-invoice double-count guard and the subscription rule
   (manual activation counts as paid, ENDED still counts historically).
2. Paid invoices and approved quotations can no longer be edited or
   deleted. Correction is a new document. Confirm this is the
   amendment flow you want, or ask for credit notes in Phase 2.
3. Cash on delivery orders show paid 0 until delivered. Confirm the
   team marks COD orders DELIVERED when cash is collected, because
   that is now the moment revenue counts them.
4. Reactivating an ended subscription now requires a duration. The
   current reactivate button sends none, so it will show the server
   message until the button is wired to ask for months (small UI
   follow-up, or create a new subscription instead).
5. One pre-existing purchase has amountPaid above its total. It was
   not corrected. Decide how to fix that record manually.
6. Deferred on purpose: lead surface and conversion chain, expiry
   automation, sequential numbering, pagination, schema work
   (Decimal money, enums, currency, stock ledger), and i18n debt.
   Each is listed above with its phase.
