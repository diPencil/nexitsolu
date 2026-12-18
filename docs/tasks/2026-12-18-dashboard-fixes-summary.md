# Dashboard fixes summary: all 128 findings (2026-12-18)

Consolidation of the dashboard logic review fixes, Phases 0 to 3
and 5 implemented, Phase 4 written as a plan below and not
implemented. Everything is left uncommitted for joint owner
review. No schema change, no migration, and no build was run in
any phase. Runtime tests: Phase 0 33, Phase 1 61, Phase 2 76,
Phase 3 50, Phase 5 smoke tests in the Phase 5 report.

Result: 88 fixed, 34 partial, 6 deferred, out of 128 findings.

Partial means the harmful part is fixed and the remainder is
named in the note. Deferred means the item needs a schema
change, an owner decision, or a separate design task, and was
not silently dropped.

## Admin frontend findings

| ID | Severity | Finding | Status | Phase | Note |
| --- | --- | --- | --- | --- | --- |
| A-01 | High | No QuotationRequest lead surface anywhere in admin | Fixed | 2 | QuotationRequest admin surface with badge, notification, and conversion. |
| A-02 | High | Silent failure on non-OK mutation responses is the default pattern | Fixed | 0 | Shared admin fetch helper surfaces server errors as toasts; modals close only on success. |
| A-03 | High | List loads assume array responses and crash or blank on error payloads | Fixed | 0 | List loads are array-guarded; error payloads never enter list state. |
| A-04 | Medium | No pagination, sort, or export on almost every list | Partial | 3 | Server pagination and search on admin lists; sort and export not added. |
| A-05 | Medium | Raw controls everywhere and labels not associated | Fixed | 5 | Admin raw controls 130 to 0 via design-system components; labels associated with htmlFor. Raw controls outside admin (49) remain separate debt. |
| A-06 | Medium | Icon-only buttons without accessible names | Fixed | 5 | Icon-only buttons have bilingual accessible names. |
| A-07 | Medium | Hover-only actions are invisible on touch and keyboard | Fixed | 5 | Hover-only actions are visible on touch and on keyboard focus-within. |
| A-08 | Medium | Modals are hand-rolled with no dialog semantics | Partial | 5 | Shared dialogs have alertdialog semantics, Escape, initial focus, and focus return; page modals have dialog role and aria-modal but no focus trap yet. |
| A-09 | Medium | ConfirmDialog allows double confirm and has no busy state | Fixed | 5 | ConfirmDialog disables while busy; double confirm cannot fire twice. |
| A-10 | Medium | Double-submit risk on most create and edit forms | Fixed | 5 | Create and edit forms guard double submit and disable the submit button while saving. |
| A-11 | Medium | Dates and numbers ignore the selected language | Fixed | 5 | Admin dates and numbers use the selected language locale. |
| A-12 | Medium | Hardcoded EGP and raw status codes in Arabic UI | Fixed | 1/5 | Shared currency and status labels; Arabic UI shows localized EGP and status names. |
| A-13 | Low | Duplicated page logic that will drift | Partial | 5 | Shared governorate, currency, status, and role labels merged; a full customers and companies page merge was judged unsafe without visual regression coverage and is documented, not done. |
| A-14 | Medium | Sidebar starts open on mobile and covers the screen | Fixed | 5 | Sidebar starts closed on mobile, open on desktop, and closes on navigation on mobile. |
| A-15 | Medium | Layout hides the public site chrome by mutating DOM siblings | Fixed | 5 | Admin layout DOM mutation removed; public chrome already returns null on admin routes. |
| A-16 | Medium | Notification click can mark read but go nowhere, and unread state is optimistic without verification | Fixed | 2 | Notification click routing covers leads, quotations, invoices, purchases, and the rest; unread state updates from the server result. |
| A-17 | Low | Notification title and message parsing assumes a pipe format | Fixed | 2 | Bilingual notification parsing splits on the first pipe only and is null-safe. |
| A-18 | Medium | Dashboard revenue label has no qualifier while revenue includes PENDING | Fixed | 1 | Revenue is collected only, labelled with its parts; booked gross is separate. |
| A-19 | Medium | Dashboard silently renders empty on stats failure and badges are decorative | Fixed | 0 | Stats failure shows an error card; badges are real counts. |
| A-20 | Low | Dashboard quick action Add Product does not add a product | Fixed | 2 | Add Product quick action links to the new product page. |
| A-21 | Medium | Activity log shows a generic sentence instead of the IP address | Fixed | 5 | Activity log shows the real IP address, with the user agent as its title. |
| A-22 | Medium | Activity filters are free text with no date range and errors look like empty results | Partial | 3/5 | Activity errors toast and clear stale totals, internal env var name removed from the UI; category is still free text and there is no date range. |
| A-23 | Low | Activity fetch race on rapid paging or filtering | Fixed | 5 | Activity fetch has a request sequence guard. |
| A-24 | High | Paid Amount falls back to full total when paidAmount is zero or missing | Fixed | 1 | Paid amount shows paidAmount or 0, never the full total fallback. |
| A-25 | Medium | Any order status transition is allowed from the UI | Fixed | 1 | Order transition table enforced server-side; UI offers legal next statuses only. |
| A-26 | Medium | Orders has no search and detail modal truncates the address | Fixed | 3 | Orders search added server-side with pagination. |
| A-27 | High | Admin product list uses the public products endpoint | Fixed | 2 | Admin-only products endpoint always includes hidden products. |
| A-28 | High | JSON.parse on shippingZones can crash the product list and edit form | Fixed | 0 | Stored JSON parsed with a guarded helper in admin. |
| A-29 | High | Shipping and category delete and seed report success unconditionally | Fixed | 0 | Delete, save, and seed report real server results with counts. |
| A-30 | Medium | Category and shipping changes do not refresh the parent page | Fixed | 2/3 | Category and shipping modals refetch parent data on close. |
| A-31 | Medium | Product form validation gaps | Fixed | 3 | Product form validation through zod schemas on create and update. |
| A-32 | Medium | Product create and edit forms have diverged | Fixed | 2 | New product form matches edit form fields, visibility toggle, and image fallback. |
| A-33 | Medium | Product detail analytics are misleading and partly unreadable | Fixed | 1/5 | Collected revenue label fixed in both languages, light-mode text fixed, loading shown, stale image and invented tag fallback removed, delivered-orders count real. |
| A-34 | Low | Product search and filter are narrower than they look | Partial | 3 | Product search covers Arabic name server-side; stock, price, and sort filters not added, and empty zone selection still means ship everywhere by design. |
| A-35 | High | Invoice and quotation totals are computed in the browser and sent as authoritative fields | Fixed | 1 | Totals recomputed server-side from line items; inconsistent money rejected. |
| A-36 | High | Paid and cancelled invoices and approved quotations remain fully editable and deletable | Fixed | 1 | PAID and CANCELLED invoices and APPROVED quotations locked for edit and delete. |
| A-37 | Medium | Invoice and quotation numbers are client-generated from the last 6 digits of the timestamp and are editable | Fixed | 3 | Server sequential numbering in transaction; numbers cannot be edited or reused. |
| A-38 | Medium | Deep link userId opens the create modal repeatedly and can preselect an invisible customer | Fixed | 5 | Deep link opens the create modal once and only for a user in the picker list. |
| A-39 | Medium | Send email has no recipient confirmation and print prints the whole admin page | Fixed | 2 | Send confirmation names document, customer, and email; print scoped to the document. |
| A-40 | Medium | Quotations have no expiry handling in the list and no conversion path | Partial | 2 | Conversion chain exists; quotation expiry is a manual status, no automatic expiry on read yet. |
| A-41 | Low | Invoice and quotation lists have no search, filter, or totals | Partial | 3 | Search and pagination added to invoice and quotation lists; list money totals are not shown. |
| A-42 | High | Admin can edit customer review text and customer messages in place | Fixed | 2 | Admin cannot rewrite review text or rating; customer messages protected. |
| A-43 | Medium | Delete message confirm dialog never closes on success | Fixed | 0 | Review confirms close only on success. |
| A-44 | Medium | Reviews have no search, sort, rating filter, or pagination, and reply is only possible on approved reviews | Fixed | 1/2/3 | Review transitions, reply on pending, search and pagination. |
| A-45 | Critical | Admin-created account password can be blank and any generated temporary password is never shown | Fixed | 0 | Temporary password shown once with copy; minimum length enforced. |
| A-46 | High | Customers page can create ADMIN accounts and then the new admin disappears | Fixed | 0 | Customers role picker offers CUSTOMER and COMPANY only. |
| A-47 | Medium | Missing i18n keys render as raw key paths | Fixed | 5 | Missing i18n keys added; English and Arabic key sets are identical and every used key resolves. |
| A-48 | Medium | Customer and company detail modal shows stale or empty data on failure and counts can mislead | Fixed | 2/5 | Detail state cleared before load, failure closes with toast, section counts are true totals. |
| A-49 | Medium | Block and delete protections are inconsistent | Fixed | 0 | Block and delete disabled with reasons for ADMIN and self accounts. |
| A-50 | Medium | Settings page has dead cards and false active badges | Fixed | 5 | Settings language card works, notification card is honest, admin badges show real account status. |
| A-51 | Medium | Settings can hang on loading and cancel does not discard edits | Fixed | 0 | Settings loading always ends; cancel restores the edit snapshot. |
| A-52 | High | Reactivating an ended subscription does not set a new end date in the UI | Fixed | 1/2 | Reactivation requires duration and sets new dates; renew action in UI. |
| A-53 | Medium | Subscription tabs hide any status other than ACTIVE or ENDED and expiry is not computed | Fixed | 2 | Expiry enforced on read; ACTIVE, EXPIRED, and HISTORY tabs with counts. |
| A-54 | Medium | Plan edit can lose its service when that service is inactive | Partial | 3 | Plan and service validation added; an inactive service on plan edit can still show blank in the picker. |
| A-55 | High | Managed IT accept and reject have no confirm and no state guard | Fixed | 2 | Managed IT decisions confirm, are state-guarded, and are final. |
| A-56 | Medium | Contact message opening shows stale UNREAD status and there is no actual reply action | Partial | 1/2/5 | Contact transitions enforced, REPLIED terminal, mailto and tel links; reply by email waits on the SMTP decision. |
| A-57 | Medium | Tech support lifecycle has dead ends and no contact actions | Fixed | 5 | Tech support can reopen, close from pending, and contact by phone, WhatsApp, or email; search matches labels, phone, and message. |
| A-58 | Medium | Supplier form and search gaps | Partial | 3 | Supplier validation and server search; remaining form polish is minor. |
| A-59 | High | Purchases cannot be corrected or paid later, and PAID can mean partially paid or zero paid | Fixed | 1 | Purchases can be corrected, paid later, and deleted with stock reversal; PAID means fully paid. |
| A-60 | Medium | Purchase stats and product picker can mislead | Partial | 2/3/5 | Admin product picker includes hidden products, Arabic search, all-time label, still-owed amount; date and supplier filters not added. |
| A-61 | Low | Internal expenses is solid but has no filtering and uses native confirm | Partial | 5 | Native confirm replaced with ConfirmDialog; expense filtering by date or category not added. |
| A-62 | High | Chat message loading has no error handling, no loading state, and race on conversation switch | Fixed | 0/2 | Chat load has loading, error with retry, and a race guard. |
| A-63 | Medium | Sent message does not appear until Pusher or next 5 second poll, and close does not update local state | Fixed | 2 | Sent reply appears immediately; Pusher and polling dedupe by message id. |
| A-64 | Medium | Chat presence and read ticks are decorative | Partial | 2 | Closed tickets reject replies and unread state is server-backed; presence and read ticks are still decorative. |
| A-65 | Medium | Large hardcoded English surfaces in Arabic mode | Fixed | 2/5 | Hardcoded English surfaces localized; remaining English is document headers and example placeholders. |
| A-66 | Low | RTL physical positioning leaks | Fixed | 5 | Search icons and label spacing use logical positioning in RTL. |
| A-67 | Low | Governorate lists are inconsistent and English only in user forms | Fixed | 5 | One shared list of all 27 governorates including Sharqia, with Arabic display names and unchanged stored values. |
| A-68 | Low | Inconsistent money and count presentation | Partial | 1/5 | Money labels and locales unified in admin; sidebar badges still show totals without pending distinction. |
| A-69 | Low | Dead imports and dead code signal unfinished surfaces | Fixed | 2/5 | Dead imports removed across admin; duplicate search icon removed. |
| A-70 | Medium | No unsaved-changes protection on long forms | Deferred | 5 | Unsaved-changes protection on long forms was not implemented; it needs a dirty-state design per form and owner priority. |
| A-71 | Low | Images have no alt text and no error fallback | Fixed | 2 | Admin images have alt text and placeholder fallback; invoice logo is local. |
| A-72 | Medium | Fetch-on-mount everywhere with no cache invalidation between pages | Partial | 2/3 | Sidebar and dashboard poll and refetch after mutations; there is still no shared cache invalidation layer. |

## Backend and API findings

| ID | Severity | Finding | Status | Phase | Note |
| --- | --- | --- | --- | --- | --- |
| B-01 | Critical | Customer DELETE is a non-transactional cascade that can destroy financial history and then fail | Fixed | 0 | Referenced customer delete returns 409 with counts; no cascade. |
| B-02 | High | Order status can jump any-to-any, including out of terminal states, with no stock or payment side effects | Fixed | 1 | Order transitions, terminal states, restock once, one notification, one transaction. |
| B-03 | High | Invoice and quotation totals are client-sent, never recomputed, and accept negative or inconsistent money | Fixed | 1 | Server-recomputed totals; negative and inconsistent money rejected. |
| B-04 | High | Purchase POST accepts negative quantity and price, decrementing stock; purchase DELETE never reverses stock | Fixed | 0 | Negative purchase rejected; completed purchase delete reverses stock. |
| B-05 | High | Quotation PATCH spreads the raw request body into Prisma (mass assignment) | Fixed | 1/3 | Allowlist PATCH schemas; unknown fields never reach Prisma. |
| B-06 | High | Invoice PDF always prints Amount Due 0.00 EGP, and both PDFs silently drop or mangle content | Fixed | 0 | Invoice PDF Amount Due is total minus paid, text-extraction verified. |
| B-07 | High | Admin user management allows lockout, one-character passwords, and status typos that unblock accounts | Fixed | 0 | Self and last-admin guards, role and status allowlists, password minimum. |
| B-08 | Medium | Customers list exposes all users including admins, unbounded, and invalid role filter 500s | Fixed | 0/3 | Invalid role filter 400; server pagination and search added in Phase 3. |
| B-09 | High | Quotation send resets decided quotations back to SENT; invoice send has no status guard or duplicate protection | Fixed | 1 | Send guards for decided quotations and cancelled invoices. |
| B-10 | Medium | Email HTML interpolates unescaped user and document fields | Fixed | 1 | User and document text HTML-escaped in send emails. |
| B-11 | Medium | SMTP and Prisma error details are returned to the client across the admin API | Fixed | 2/3 | Raw error details removed from admin responses on touched routes. |
| B-12 | High | Subscriptions cannot be renewed, accept negative money and duration, and can be resurrected after ending | Fixed | 1/2 | Subscription validation, renewal, and expiry on read. |
| B-13 | Medium | Stats revenue includes PENDING orders, is all-time only, and top customers rank by order count including cancelled | Partial | 1/3 | Collected revenue and top customers exclude cancelled; stats are still all-time, no period filter. |
| B-14 | Medium | Almost every list endpoint is unbounded, and several embed full relation graphs | Fixed | 3 | Server pagination, search, and summaries; legacy arrays bounded at 500 for pickers. |
| B-15 | Medium | Audit logging is best-effort, outcome-blind, and missing for the most sensitive mutations | Fixed | 3 | Activity logging completed for money, status, delete, and conversion actions. |
| B-16 | Medium | Middleware performs no admin gating, so every route is one forgotten check away from exposure | Fixed | 2 | Middleware gates every admin API route, with the public shipping GET exception. |
| B-17 | Medium | JWT refresh fails open on database errors, sessions have no explicit max age, and blocked users keep a valid identity token | Partial | 0 | Explicit 30 day session and JWT max age; full session revocation stays open (R-11). |
| B-18 | Medium | Subscription plan and service integrity rests on name and key strings with check-then-delete races | Fixed | 0 | Plan and service delete and rename guards with counts. |
| B-19 | Medium | Review moderation can rewrite customer words and duplicates replies on retry | Fixed | 2 | Review moderation cannot rewrite customer words; reply retries do not duplicate. |
| B-20 | Medium | Support conversations can be answered after closing, and closing never records closedAt | Fixed | 1/2 | closedAt recorded once; closed conversations reject replies. |
| B-21 | Medium | Category and shipping edits orphan products and accept negative shipping prices | Fixed | 0/3 | Category and shipping rename and delete guards; negative shipping price rejected. |
| B-22 | Low | SMTP test is a side-effecting GET with no throttling that discloses mail configuration | Fixed | 2 | SMTP test is POST only, verify only, throttled, and discloses no configuration. |
| B-23 | Low | Notification mark-read has no ownership check, and lead-type records are hard-deleted with free-string statuses | Fixed | 0/1/2 | Notification ownership scoped; lead records protected from hard delete; status allowlists. |
| B-24 | Low | Malformed input crashes several routes instead of returning 400 | Partial | 0/3 | Admin and touched public routes return 400 with field errors; untouched customer routes remain. |
| B-25 | Low | PDF and email documents disagree with each other and with the data | Partial | 0/1 | PDF amount due and email totals use stored server totals; deeper PDF content fidelity remains. |
| B-26 | Low | No idempotency anywhere, so retries and double-clicks duplicate business records | Partial | 2/3 | Checkout idempotency and unique numbering; general mutation idempotency keys not added. |
| B-27 | Low | Concurrency control is absent; concurrent edits are last-write-wins | Deferred | 4 | Concurrency control needs version columns or an equivalent schema decision. |
| B-28 | Low | Minor correctness and consistency issues | Partial | 3/5 | Minor correctness items addressed where touched; no separate sweep was run. |

## Database and cross-layer findings

| ID | Severity | Finding | Status | Phase | Note |
| --- | --- | --- | --- | --- | --- |
| C-01 | Critical | Manual cascade deletes are non-transactional and incomplete, so a delete can destroy child data and then fail. | Fixed | 0 | Manual cascades replaced by reference guards plus single-transaction deletes. |
| C-02 | Critical | QuotationRequest leads are written to a table no admin surface can read. | Fixed | 2 | Leads are visible, notified, and convertible in admin. |
| C-03 | Critical | Dashboard revenue counts unpaid and unshipped orders at gross total, and ignores invoices and subscriptions. | Fixed | 1 | Collected revenue from orders, paid invoices, and subscriptions, each labelled. |
| C-04 | Critical | Human-facing numbers are generated by counting rows or slicing the clock, so they collide and get reused. | Fixed | 3 | Unique server numbering issued in transaction; deleted numbers are not reused. A sequence table is Phase 4. |
| C-05 | Critical | Schema changes ship through `db push --accept-data-loss` at build time, with a conflicting SQLite runtime path. | Partial | 3/4 | Build no longer runs db push or touches the database; Prisma migrations and SQLite remnant removal are Phase 4. |
| C-06 | High | Twelve status fields are free strings, every admin PATCH accepts any value, and vocabularies drift between layers. | Fixed | 1 | Shared status allowlists and transition tables enforced on admin routes; columns stay strings until Phase 4. |
| C-07 | High | Money is Float in 21 fields, tax is a percent stored beside money, and invoice/quotation totals are never recomputed on the server. | Partial | 1/4 | Totals recomputed on the server; Float money becomes Decimal in Phase 4. |
| C-08 | High | No soft delete anywhere; financial and identity records hard-delete with no trace. | Deferred | 4 | Soft delete needs schema columns and the owner retention decision; guards are the substitute. |
| C-09 | High | Almost no indexes and almost no pagination; every admin list loads the whole table. | Partial | 3/4 | Pagination done; database indexes are Phase 4. |
| C-10 | High | No conversion chain: quotation request to quotation to invoice to order are four disconnected tables. | Fixed | 2 | Request to quotation to invoice to order chain with double-conversion guards; link markers until Phase 4 foreign keys. |
| C-11 | High | Subscriptions have dates but no billing lifecycle, and expiry is never enforced. | Partial | 2 | Renewal and expiry on read; automated billing and reminders need the owner billing decision. |
| C-12 | High | The cart checkout path is broken against the current order API; only the checkout page path can create orders. | Fixed | 2 | Single checkout path with idempotency key and honest cash on delivery state. |
| C-13 | High | Order status changes have no transition rules, no stock restoration, and payment claims are not unique or verified. | Fixed | 1/2 | Transition rules, restock on cancel, checkout idempotency, transaction reference reuse blocked. |
| C-14 | High | Purchases inflate a stock-value figure that is not stock value, and purchase payment state cannot evolve. | Partial | 1/5 | Purchase payment state evolves with pay-later; purchase value labelled all-time with still-owed amount; stock ledger is Phase 4. |
| C-15 | High | Loose string links replace foreign keys in five places, and renames or deletes orphan silently. | Partial | 0/4 | Delete and rename guards stop orphaning; real foreign keys are Phase 4. |
| C-16 | High | Missing unique constraints and missing identity fields: no SKU, duplicate suppliers, duplicate reviews, duplicate payment references. | Deferred | 4 | Unique constraints and SKU need schema work and data cleanup first. |
| C-17 | High | JSON and stringly-typed fields carry structured data with no schema, and two of them can crash admin pages. | Partial | 0/3/4 | Safe JSON parsing and write-shape validation; structured columns are Phase 4. |
| C-18 | High | Bootstrap and seed behavior can resurrect deleted catalog data, never repair partial data, and promote a reserved account. | Fixed | 0 | Public GET no longer seeds; seed paths report created and skipped, never overwrite. |
| C-19 | Medium | Timestamp coverage is uneven and lifecycle events have no timestamps. | Deferred | 4 | Lifecycle timestamps need schema columns. |
| C-20 | Medium | Nullable fields are treated as non-null or falsy-zero in several render and write paths. | Partial | 1/3 | Nullable and zero handling corrected on touched paths; no full sweep. |
| C-21 | Medium | Activity log coverage is partial, best-effort, and after the fact. | Fixed | 3 | Activity coverage completed for sensitive mutations, without secrets in logs. |
| C-22 | Medium | Notifications are write-mostly: no links, no retention, customer copies have no read path. | Partial | 2 | Bounded notifications, click routing, customer read endpoint; retention policy and customer notification UI need an owner decision. |
| C-23 | Medium | Review, message and support flows leak moderation state and lack assignment data. | Fixed | 2 | Review and message moderation state protected; pipe-safe parsing. |
| C-24 | Medium | Stats counts are all-time, all-status totals presented as operational badges. | Partial | 1/2 | Dashboard counts split live and expired subscriptions; sidebar badges are still all-time totals. |
| C-25 | Medium | No currency anywhere; EGP is hardcoded in UI, PDF and email while amounts are bare Floats. | Partial | 1/5/4 | EGP label explicit and localized; a currency column is Phase 4. |
| C-26 | Medium | Image and file URL fields have no storage lifecycle. | Partial | 2 | Image URL validation and display fallbacks; upload storage lifecycle and orphan cleanup deferred. |
| C-27 | Medium | No check constraints or range validation on quantities, ratings, dates or stock. | Partial | 1/3/4 | Range validation in application code; database check constraints are Phase 4. |
| C-28 | Low | Favorite and Wishlist duplication, and other twin-concept drift. | Deferred | 4 | Favorite and Wishlist duplication needs a schema and product decision. |

## Phase 4 written plan: schema and migrations (owner-gated, not implemented)

Nothing in this section was executed. Each step needs explicit
owner approval, a backup, and a rehearsal on a copy of the
database before it touches the real one. The ERD is updated in
the same task as each schema change, per the database gate.

### Owner decisions needed first

1. Retention: soft delete with deletedAt and deletedBy on users,
   products, orders, invoices, and quotations, or keep hard
   delete blocked by guards. This decides C-08 and B-27 shape.
2. Currency: EGP only, or a currency column now (C-25).
3. Subscription billing: manual renewal, or automated expiry,
   reminders, and invoicing (C-11).
4. Document correction: new document only, or credit notes for
   paid invoices and approved quotations.
5. Favorite versus Wishlist: merge into one concept or keep
   both with distinct meanings (C-28).
6. Rate limiting store: single instance in-memory is enough, or
   a shared store for multiple instances (R-12).

### Sequence

1. Baseline migration: adopt Prisma Migrate, generate the
   initial migration from the current schema, mark it applied
   on the existing database without changing data, and remove
   the SQLite and LibSQL remnants so MySQL is the only runtime
   path (C-05, R-13). Rehearse on a restored backup copy.
2. Data cleanup report before constraints: duplicate SKUs,
   suppliers, reviews, and payment references, orphan string
   links, and the one purchase with amountPaid above its total
   are reported read-only for owner decisions (C-16).
3. Foreign keys replacing string links: category slug,
   shipping zone name, subscription plan name and service key,
   quotation request to quotation, and quotation to invoice
   (replacing the Phase 2 notes markers) (C-15, C-10).
4. Money as Decimal with a currency column if approved, tax
   percent separated from money, and check constraints for
   quantities, ratings, dates, and stock (C-07, C-25, C-27).
5. Status enums for the twelve status fields, mapped from the
   Phase 1 transition tables after a live-values report (C-06).
6. Unique constraints and SKU after cleanup, indexes for admin
   list filters and foreign keys (C-16, C-09).
7. Sequence table for order, ticket, invoice, and quotation
   numbering, seeded from current maxima and issuance records
   (C-04).
8. Soft delete columns and lifecycle timestamps if approved,
   plus version columns for optimistic concurrency (C-08,
   C-19, B-27).
9. Structured JSON columns for shipping zones, gallery, and
   document items, replacing stringly-typed fields (C-17).

### Rehearsal and backup steps for every schema task

- Full database backup before the task, restore tested on a
  separate copy, never only a dump file that was never read.
- Migration applied to the copy first, row counts and money
  totals compared before and after, application smoke tests
  against the copy.
- Rollback plan written before applying: restore point, and
  which code version pairs with which schema version.
- Apply in a maintenance window, verify counts and totals
  again, then record the delivery in docs/workflow.md with
  the migration name.

### What stays true until Phase 4

- The build script does not touch the database (Phase 3).
- Delete guards, transition tables, application validation,
  and issuance records carry the integrity load.
- No db push against any real database.
