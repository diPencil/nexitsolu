# Phase 4 schema plan (owner-gated, not executed)

Written 2026-12-18 as the R3 deliverable for every finding whose
structural fix needs a migration: B2-06 unique constraints,
B2-14 sequence table, B2-23 retention and billing jobs, B2-24
review uniqueness, B2-26 admin MFA storage, C2-02 standalone
invoice flag, C2-04 invoice amount paid, C2-07 schema integrity,
C2-10 retention. Nothing in this plan has been run. No schema
change, migration, or db push is authorized by this document;
each step below needs the owner's explicit approval in a
separate task, with docs/ERD.md updated in the same change.

## Owner decisions required first

1. Revenue definition: collected-only (current assumption) or
   another rule, and whether an unlinked paid invoice is a
   legitimate standalone sale or always an error. This decides
   the C2-02 flag design and the stats queries.
2. Retention periods per table: activity log, notifications,
   contact messages, tech support, quotation leads, reviews,
   and how long deleted financial documents stay recoverable.
3. Document correction flow: new document versus credit note,
   which decides whether paid invoices gain correction columns.
4. Subscription billing model: manual collection only, or
   automated reminders and charging, which decides the payment
   table shape and the scheduler jobs.
5. Currency scope: EGP only with an explicit currency column,
   or multi-currency pricing.
6. Admin MFA: TOTP for ADMIN accounts before public launch,
   and who holds recovery codes.
7. Favorite versus Wishlist: keep both twin models or merge.

## Migration baseline (do this before any schema change)

The project has no migrations folder and the live database was
shaped outside migration history. The first Phase 4 step is a
baseline, not a change:

1. Full backup of the production database (mysqldump with
   routines and triggers), stored outside the server, with a
   restore rehearsed into a scratch database and row counts
   compared per table.
2. `prisma migrate diff` from the live database to
   prisma/schema.prisma; reconcile every difference in writing
   (the schema file and the database must agree before
   baselining; comments do not migrate and are ignored).
3. Create the baseline migration with
   `prisma migrate diff --from-empty --to-schema-datamodel`
   and mark it applied on existing databases with
   `prisma migrate resolve --applied`, so no table is recreated.
4. From then on: `prisma migrate dev` locally, review the SQL,
   `prisma migrate deploy` in the deployment runbook. The build
   script never touches the database (already true since
   Phase 3), and runtime db push is gone (R3, B2-22).
5. Rehearsal for every migration: restore the latest backup
   into scratch, run the migration, run the app against it,
   run the runtime test suites with marker records, compare
   money totals before and after. Rollback is restore from
   backup plus redeploy of the previous commit; there is no
   down-migration promise for destructive steps, which is why
   destructive steps are split into add, backfill, switch,
   drop across separate releases.

## Unique constraints and idempotency

- Order.checkoutKey column (nullable) with a unique constraint
  scoped per user, replacing the notes marker. Backfill from
  existing markers, then drop marker parsing.
- Order.transactionId unique where not null, after normalizing
  stored references the same way checkout does now (case,
  spaces, hyphens) and resolving existing duplicates by hand
  with the owner. MariaDB unique indexes allow multiple NULLs,
  which matches cash-on-delivery orders.
- Review unique (userId, productId), after the orphan report
  shows zero duplicate groups or the owner picks survivors.
- Product.sku nullable unique, backfilled only for products
  that have a real SKU; never invent SKUs.
- Supplier name or tax identifier unique only if the owner
  confirms duplicates are never legitimate.
- User email and username stay unique; add a normalized
  username column if case-insensitive username login must be
  structural rather than collation-dependent (B2-26).

## Foreign keys replacing string links

- Product.category slug becomes categoryId referencing
  Category, keeping the slug as a display and filter field
  during transition. The orphan report (R3) lists products
  whose category does not exist; those are fixed by hand first.
- Product.shippingZones JSON string becomes a join table
  ProductShippingZone, or a JSON column with validation if the
  owner prefers keeping it simple. The orphan report lists
  unknown zone names.
- Subscription.planName and serviceKey become planId and
  serviceId references; SubscriptionPlan.serviceKey likewise.
- Conversion markers in notes (quotation to invoice, checkout
  key, subscription payment ledger references) become real
  columns: Invoice.quotationId, Order.checkoutKey, and the
  payment table below.
- Explicit onDelete behavior per relation, replacing reliance
  on delete guards: financial history restricts, review
  messages cascade, activity log actor sets null. Guards stay
  as the user-facing explanation layer.

## Money: Decimal and currency

- All 21 Float money fields become Decimal(12,2): Product
  price and discountPrice, Order total and paidAmount,
  OrderItem price, ShippingZone price, Subscription amount,
  SubscriptionPlan price, Invoice and Quotation amount,
  subtotal, discount, Purchase unitPrice, totalPrice,
  amountPaid, InternalExpense amount. Tax percent becomes
  Decimal(5,2) and is documented as a percent, not money.
- Add currency CHAR(3) default 'EGP' on Order, Invoice,
  Quotation, Subscription, and Product, even if EGP stays the
  only value, so amounts are never bare numbers again.
- Invoice.amountPaid Decimal default 0 plus a standalone flag
  (or order link required) per the revenue decision; this
  closes C2-04 partial payments on unlinked invoices and makes
  the C2-02 double count structurally impossible or explicit.
- Backfill with exact decimal conversion, then compare sums
  per table before and after in the rehearsal; Float rounding
  differences are reported, never silently absorbed.

## Payment table

- One Payment table for subscription payments first (replacing
  the ActivityLog ledger from R1, C2-01): id, subscriptionId,
  amount, currency, method, reference, collectedAt, recordedBy,
  period start and end, createdAt. Migrate ledger rows and the
  legacy baseline records, verify collected totals match.
- Order and invoice payments join the same table only if the
  owner wants one money ledger; otherwise paidAmount stays a
  summary column maintained by transactions.

## Enums and check constraints

- Status strings become Prisma enums per entity, generated
  from lib/shared/status-transitions.ts so the table, schema,
  and labels cannot drift again (C2-03): user, conversation,
  subscription, managed IT, review, contact message, tech
  support, invoice, quotation, quotation request, purchase and
  its payment status. Unknown stored values are listed and
  mapped by hand before the enum migration; nothing is coerced
  silently.
- Check constraints: rating between 1 and 5, stock and
  quantities at or above 0, price above 0, discount below
  price, paidAmount between 0 and total, endDate after
  startDate. Application validation (R3, B2-27) stays as the
  friendly error layer.

## Soft delete and retention

- deletedAt on User, Product, Invoice, Quotation, Order, and
  Subscription, with every read path filtering it and the
  admin UI showing a trash view. Financial rows are never
  hard-deleted after this.
- Retention jobs run through the maintenance endpoint design
  (R3, B2-23) once periods are decided: notifications, contact
  messages, resolved tech support, stale leads, and activity
  log rows older than the period, with NUMBER_ISSUED rows
  exempt until the sequence table exists, and NexBot learning
  rows under their own rule.
- Image and file URL lifecycle: an uploads table or storage
  inventory so orphaned files are enumerable before deletion.

## Indexes

Add indexes for the query shapes the app actually runs:
Order (userId, createdAt), (status, createdAt), transactionId;
Invoice (userId, status), orderId; QuotationRequest (status,
createdAt); Conversation (userId, status); Message
(conversationId, createdAt); Review (productId, status);
Subscription (userId, status), endDate; ActivityLog (action,
resourceType, resourceId) and (category, createdAt);
Notification (userId, isRead, createdAt); Product (category,
active); Purchase (supplierId), (productId). Verify with
EXPLAIN on the rehearsal database, not by assumption.

## Sequence table for document numbering

- DocumentSequence (kind primary key, nextValue) updated with
  an atomic increment inside the creation transaction,
  replacing issuance-log lookups (R3, B2-14). Seed each kind
  above the highest issued number, keep the unique constraints
  on orderNumber, ticketId, invoiceNo, quotationNo as the
  backstop, and only then allow NUMBER_ISSUED activity rows to
  age out under retention.

## Admin MFA and auth hardening

- TotpSecret and recovery-code hashes on User, enrolment flow
  for ADMIN accounts, step-up confirmation for destructive
  admin actions if the owner wants it. Login enumeration and
  case handling are already fixed in code (R3, B2-26); MFA is
  the remaining owner decision, recommended before any public
  launch.

## Order of execution (each step its own approved task)

1. Backup, restore rehearsal, migration baseline.
2. Indexes and check constraints (additive, low risk).
3. Unique constraints after duplicate cleanup reports are
   clean, with the orphan report as the gate.
4. Sequence table and checkout key column.
5. Payment table and subscription ledger migration.
6. Decimal money and currency, with totals reconciliation.
7. Foreign keys for category, zones, plans, conversions.
8. Enums generated from the transition table.
9. Soft delete, retention jobs, MFA.

Every step: plan and report in docs/tasks, ERD updated,
runtime tests on marker records, type check against the
recorded baseline, verify-project.py PASS, joint owner review
before commit, no push without the owner.
