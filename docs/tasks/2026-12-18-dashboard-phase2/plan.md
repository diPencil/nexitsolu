# Dashboard Phase 2 Plan: Leads, Conversion, Workflows

Owner instruction: fix the remaining Phase 2 problems, do not break
anything, joint review at the end, no commit and no push.

## Scope

Phase 2 rows of the solutions report: A-16, A-17, A-20, A-27, A-30,
A-32, A-39, A-42, A-55, A-63, A-65, A-69, A-71, B-11, B-16, B-22,
C-12, C-22, C-23, C-26. Plus the Phase 2 workflow chain the owner
named: QuotationRequest admin surface with badge, notification and
stats count (A-01, C-02), request to quotation to invoice conversion
with double-conversion and double-billing guards (C-10, A-40),
subscription renewal and expiry (A-52, A-53, B-12, C-11), review,
ticket and message workflow rules (A-42, A-44, A-56, B-20, C-23),
single checkout path (C-12), and contact, tech-support and managed-IT
lead handling consistency (A-55).

## Owner defaults applied

- Subscriptions: manual renewal extends endDate from
  max(today, current endDate). Expiry is enforced on read: an ACTIVE
  subscription past its endDate reads as EXPIRED everywhere (admin
  list, customer list, stats, profile) with no destructive job.
  Reactivate and renew UI ask for duration months.
- No hard delete of records with history; decided leads and reviews
  are closed, hidden or kept, not erased.
- Currency labels stay EGP.
- No schema change, no migration, no db push, no build. Conversion
  links use existing fields only: Invoice.orderId is a real relation;
  request to quotation and quotation to invoice links are recorded
  as structured references in the existing notes field because no
  foreign key exists and adding one needs the Phase 4 schema gate.
- No visual redesign. The new quotation-requests admin page follows
  the existing contact-messages and managed-it card and modal pattern,
  EN and AR with RTL, using design-system form controls so the raw
  control count does not grow.

## Verification plan

Runtime tests on the local database with disposable
phase2-test marker records, cleaned up after, temporary admin
deleted: public lead creation appears in admin list with badge count
and admin notification, status update, convert request to quotation
once with the second attempt blocked, quotation to invoice with
double-billing blocked, invoice order linking guards, subscription
renew extends from the later date and expired reads EXPIRED, review
text and rating edit blocked, closed ticket reply blocked, cart
checkout routes to the single checkout path and one checkout creates
exactly one order with honest COD paidAmount, middleware admin gate,
SMTP test hardening, error detail sanitization. Static: TypeScript
same 3 baseline errors, verify-project PASS, UI controls at or below
181, no em dash in changed files, home 200.
