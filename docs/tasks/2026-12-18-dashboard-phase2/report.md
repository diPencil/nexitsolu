# Dashboard Phase 2 Report: Leads, Conversion, Workflows

Status: implemented and runtime-verified on the local database.
Left uncommitted for joint owner review. No schema change, no
migration, no build, no redesign, no pre-existing record modified
or deleted, no real email sent.

## Owner defaults applied (pending joint review)

- Subscription manual renewal extends endDate from
  max(today, current endDate). Renewing early never loses paid days;
  renewing after expiry starts from today.
- Expiry is enforced on read: a stored ACTIVE subscription past its
  endDate reads as EXPIRED in the admin list, the customer endpoint,
  the profile card, and the dashboard counts. No destructive expiry
  job rewrites stored status.
- The reactivate UI now asks for duration months (the Phase 1
  leftover) and renews through the same path for ACTIVE, EXPIRED,
  and ENDED subscriptions.
- No hard delete with history: decided managed IT requests, replied
  contact messages, and resolved or closed tech support requests
  cannot be deleted; quotation requests have no delete at all.
- Currency labels are EGP.

## Conversion chain without schema change

The schema has no foreign keys for request to quotation or
quotation to invoice, and this phase may not change the schema.
Links therefore use existing fields only:

- Request to quotation: structured marker
  `[quotation-request:<id>]` in Quotation.notes, plus the request
  status CONVERTED. Double conversion is blocked by both the status
  and the marker, claimed inside a transaction.
- Quotation to invoice: structured marker `[quotation:<id>]` in
  Invoice.notes. Only APPROVED quotations convert. A second
  non-cancelled invoice for the same quotation is blocked, including
  a manually created invoice carrying the marker.
- Invoice to order: the real Invoice.orderId relation, now guarded:
  the order must exist, belong to the same customer, not be
  cancelled, and not already have a non-cancelled invoice.
- Proper foreign keys for the first two links are deferred to the
  Phase 4 schema gate. Review point: the markers are visible in the
  notes field of converted documents.

A guest lead converts only when an admin picks an existing customer
(or the lead email matches an account, or the lead was submitted
signed in). No account is invented; otherwise conversion returns
409 telling the admin to pick or create the customer first.

## Per-finding status (Phase 2 rows of the solutions report)

| ID | Status | What changed |
| --- | --- | --- |
| A-16 | Fixed | Managed IT: IN_REVIEW step wired end to end, accept and reject only from PENDING or IN_REVIEW with a confirmation naming the company, decided requests show the final decision, decided requests cannot be deleted, errors sanitized. |
| A-17 | Fixed | Admin messages: a sent reply appears immediately from the server response, Pusher and polling dedupe by message id, the conversation list refreshes, close state resets when switching tickets. Closed tickets reject admin and customer replies with 409; a new customer message opens a new ticket. |
| A-20 | Fixed | Reviews: admin can no longer rewrite comment or rating (409, text verified unchanged), review messages cannot be edited, customer messages cannot be deleted by admin, reply works on PENDING and APPROVED, reply retries do not duplicate, hard delete only from TRASHED. Public list shows APPROVED only plus the author own PENDING; rating is validated 1 to 5, duplicate pending or approved review is 409. |
| A-27 | Fixed | New admin-only products endpoint always includes hidden products; admin product list and purchase product picker use it. Public list still excludes hidden. Runtime verified both sides. |
| A-30 | Fixed | Cart checkout no longer posts a partial payload to the order API; it routes to the checkout page, the single order creation path. Shipping is no longer promised free in the cart. Checkout sends an idempotency key stored as a marker in Order.notes; a retry returns the same order, stock decrements once, cash on delivery paidAmount stays 0 until delivery, and a wallet or InstaPay transaction id cannot be reused across orders. |
| A-32 | Fixed | New product page now has the tag field and the store visibility toggle matching the edit modal, bilingual labels, image preview fallback, dead governorate list and imports removed. |
| A-39 | Fixed | Invoice and quotation send now require a confirmation naming the document, customer, and email. Invoice view uses the local logo with an error fallback, print stays scoped to the invoice area, null amounts render as 0.00. |
| A-42 | Fixed | Subscription lifecycle: renew action with duration months, expiry on read as EXPIRED, ACTIVE, EXPIRED, and HISTORY tabs with counts, reactivate asks months, customer endpoint returns full history with effective status, dashboard counts split live and expired. |
| A-55 | Fixed | Admin quick action Add Product links to the new product page. |
| A-63 | Fixed | QuotationRequest admin surface: list, search, status filter, detail, status actions per transition table, convert panel, sidebar entry with new lead badge, stats counts, admin notification on new lead. Opening a new lead marks it REVIEWED. Manual CONVERTED is blocked; only conversion sets it. |
| A-65 | Partial | Touched surfaces bilingual: new lead page, subscription renew modal and tabs, product edit and new labels, invoice order link, supplier save toast, cart shipping text. Remaining hardcoded English elsewhere in admin is unchanged legacy debt for a later sweep. |
| A-69 | Partial | Dead imports removed on touched pages (orders, invoices, new product, cart, reviews). A full dead code sweep was not done; no behavior change. |
| A-71 | Fixed | Product images in admin list, detail, gallery, and form previews have alt text and a placeholder fallback; invoice logo is local with fallback. |
| B-11 | Fixed | Raw error details removed from admin responses on touched routes (stats, managed IT, messages, internal expenses, invoice and quotation send). Send failures return a generic message with no provider code or response. |
| B-16 | Fixed | Middleware now gates every /api/admin route: no token 401, non-admin 403, missing secret fails closed. One deliberate exception: GET shipping zones stays public because storefront checkout reads it. Inline route checks remain the authority. |
| B-22 | Fixed | SMTP test is POST only (GET 405), admin only, verify only and sends nothing, returns no host, username, or provider detail, throttled to one attempt per 30 seconds. The POST success path was not runtime tested because that would contact the real SMTP server, which this phase forbids. |
| C-12 | Fixed | Product create and update validate image and gallery URLs (http, https, or site-relative only; script and data URLs rejected), invoice file URL validated, admin images fall back to placeholder. |
| C-22 | Partial | Admin notifications bounded to the latest 50, notification click routing covers leads, quotations, invoices, and purchases, bilingual text parsing is pipe-safe, and customers now have an own-notifications read and mark-read endpoint. Deferred: retention or cleanup policy and a customer notification UI surface, which need an owner decision. |
| C-23 | Fixed | Notification parsing splits on the first pipe only and is null-safe, so message text containing pipes no longer breaks the second language. |
| C-26 | Partial | Image URL validation and display fallbacks are in. Deferred to a later phase: upload storage lifecycle, orphan cleanup, and order image snapshots, which need storage and schema decisions. |

## Lead handling consistency

- Public quotation request intake validates input, links a signed
  in user, never attaches a guest email to an existing account,
  notifies admins, and treats email as best effort after the lead is
  saved, so a mail failure no longer reports failure for a saved
  lead. Reserved test domains skip SMTP entirely.
- Contact messages: replied messages are kept as history and cannot
  be deleted. A real reply-by-email action was not added; sending
  mail from the dashboard needs the owner SMTP decision, so this
  stays a review point rather than a fake send button.
- Tech support: resolved or closed requests cannot be deleted.

## Verification

- Runtime: 76 pass, 0 fail against the running dev server and local
  database with disposable phase2-test marker records, including
  lead creation to badge and notification, status rules, conversion
  once and second blocked, quotation to invoice double-billing
  guard, invoice and order linking guards, checkout idempotency
  with honest cash on delivery state, subscription renew and expiry
  on read, review edit blocks, closed ticket reply blocks, managed
  IT finality, delete guards, hidden product visibility, middleware
  gate with the public shipping exception, and SMTP GET 405.
  Evidence: evidence/runtime-tests.txt.
- Cleanup: marker users, products, requests, and notifications
  remaining all 0; temporary admin deleted with the marker users.
- TypeScript: exactly the 3 pre-existing baseline errors, 0 new.
- verify-project: PASS, 0 failures, 0 warnings.
- check-ui-controls: 179 raw controls, below the 181 baseline.
- Em dash scan on changed files: 0.
- Home page HTTP 200; cart, checkout, and the new and changed admin
  pages all return 200. Dev server left running.
- No commit, no push, no schema change, no migration, no build.

## Review points for joint review

1. Conversion link markers are visible in document notes until the
   Phase 4 schema gate adds real foreign keys.
2. Guest lead conversion requires picking or creating the customer
   first; no account is auto-created.
3. Contact message reply by email is not implemented; it waits on
   the SMTP provider decision. Replied history is protected.
4. Customer notifications have an API but no profile UI yet, and no
   retention policy.
5. A-65 and A-69 remain partial outside touched surfaces.
6. Image storage lifecycle (C-26) remains partial.
7. The public shipping zones GET exception in the middleware gate.
