# Dashboard Phase 0 Report: Guards and Visibility

Status: implemented and runtime-verified on the local database.
Left uncommitted for joint owner review. No schema change, no migration,
no revenue number change, no redesign.

## Per-finding status

| ID | Status | What changed |
| --- | --- | --- |
| A-02 | Fixed | All admin mutations go through `lib/shared/admin-fetch.ts`; non-OK shows a toast with the server message; modals and confirms close only on success. |
| A-03 | Fixed | List loads are array-guarded (`ensureArray`); error payloads never enter list state; failures toast and clear the list. Layout polling stays quiet but guarded. |
| A-19 | Fixed | Dashboard stats failure shows an error card with the server message instead of silent empty cards. |
| A-28 | Fixed | Stored `shippingZones` and managed-IT `services` JSON parsed with a guarded helper; no unguarded `JSON.parse` left in admin pages. |
| A-29 | Fixed | Shipping and category delete, save, and seed report the real server result with created, skipped, and failed counts; success toast only on success. |
| A-43 | Fixed | Reviews delete-message, hard-delete, and status confirms close only on success and stay open with a server toast on failure. |
| A-45 | Fixed | Generated temporary password is shown once in a dialog with copy button and save warning in customers and companies; close clears it. Blank password means generated; 1 to 7 characters rejected client and server. |
| A-46 | Fixed | Customers role picker offers only CUSTOMER and COMPANY; companies payload forces COMPANY. |
| A-49 | Fixed | Block and delete disabled with an explanatory title for ADMIN and self accounts; delete confirm warns that referenced records are blocked by the server. |
| A-51 | Fixed | Settings loading always ends, fetch failure toasts, cancel restores the snapshot taken on entering edit. |
| A-62 | Fixed | Chat load has loading and inline error state with retry, a request-id race guard, and send or close failures toast and keep state. |
| B-01 | Fixed | Customer delete no longer cascades. Referenced users return 409 naming reference counts and suggesting BLOCKED. Unreferenced delete is a single transaction; FK races map to 409. Same pattern for product, supplier, and order deletes. |
| B-04 | Fixed | Purchase create rejects non-positive or non-integer quantity and negative price; stock unchanged on rejection. Deleting a COMPLETED purchase reverses stock in the same transaction, or 409 if stock would go negative. Non-completed delete changes no stock. |
| B-06 | Fixed | Invoice PDF Amount Due is total minus paid, never negative. Invoice has no paidAmount column, so paid comes from the linked order; PAID and CANCELLED print 0.00. Verified by text extraction: partial 600.00, paid 0.00, unpaid 1000.00 EGP. Quotation PDF got crash guards only. |
| B-07 | Fixed | Self demote, block, and delete blocked 409. Last active ADMIN demote, block, and delete blocked 409. Role and status allowlists, password minimum 8 when provided, duplicate email or username 409. |
| B-08 | Partial | Invalid role filter returns 400, missing user returns 404, safe-user select kept. Pagination and admin exposure in the list are deferred because changing the response shape would break the dashboard contract (Phase 3). |
| B-17 | Fixed (safe part) | Explicit session and JWT maxAge of 30 days, updateAge 24 hours. Database-error refresh keeps prior claims with no elevation and retries next request. Full session revocation stays open (R-11). |
| B-18 | Fixed | Plan delete blocked by subscriptions matching plan name and service key; service delete blocked by subscriptions and plans; renames that would orphan are blocked 409 with counts. Existing PLAN_IN_USE and SERVICE_IN_USE codes preserved. |
| B-23 | Partial | Notification mark-read is scoped to the session user; another user notification returns 404; mark-all is own only; malformed body returns 400. Lead-record hard delete and free-string statuses are deferred to their workflow phase. |
| B-24 | Partial | Touched routes return 400 for malformed JSON, missing ids, and invalid numbers; activity-logs page and limit are clamped; shipping validates price. Untouched routes keep the old pattern (Phase 3). |
| C-01 | Fixed | Manual cascades replaced by reference guards plus single-transaction deletes. |
| C-08 | Deferred | No soft delete: it needs schema columns and the owner retention decision. Guards plus activity logging on deletes are the Phase 0 substitute. |
| C-15 | Partial | Delete and rename guards stop orphaning for category slug, shipping zone name, service key, and plan name. Foreign keys need schema work (Phase 4). Check-then-delete races remain possible on string links. |
| C-17 | Partial | Stored JSON parsed safely; product create and update reject malformed shippingZones. Invoice and quotation items write-shape validation is deferred (Phase 1 and 3). |
| C-18 | Fixed | Public subscription-services GET no longer seeds. Admin seed paths report created and skipped counts and never overwrite existing rows. Service and subscription writes no longer reseed a deleted catalog. Default-admin bootstrap verified env-password only, zero-admins only. |

Revenue labels: dashboard and product-detail revenue now read as gross
including unpaid, in English and Arabic. Numbers are unchanged until the
owner defines revenue in Phase 1.

## Files changed (47 code and locale files, plus docs)

New: `lib/shared/admin-api.ts`, `lib/shared/admin-fetch.ts`,
`components/feedback/temporary-password-dialog.tsx`.
Backend: admin customers, customers/[id], orders, suppliers, categories,
shipping, purchases, notifications, activity-logs, subscription-plans,
subscription-plans/[id], subscription-services,
subscription-services/[id], subscriptions, invoices/pdf, quotations/pdf,
products, products/[id], subscription-services (public), `lib/auth/auth.ts`.
Frontend: all 22 admin files (layout, dashboard, activity, orders,
products, products/new, invoices, quotations, reviews, customers,
companies, subscriptions, subscription-plans, subscription-services,
managed-it, tech-support, suppliers, purchases, internal-expenses,
contact-messages, messages, settings) and `locales/en.json`,
`locales/ar.json` (new `admin.phase0.*` keys, identical key sets).
Docs: this task folder and the `docs/workflow.md` delivery record.

## Verification evidence

See `evidence/runtime-tests.txt`. Summary: runtime tests 33 pass, 0 fail,
on disposable marker records against the local database, cleaned up after
(marker users remaining 0, temporary admin deleted). Covered:
unauthenticated admin API 401, home 200, login reachable, temporary
admin login, blank-password create returns a one-time temporary password
that logs in, weak password 400, invalid role filter 400, malformed JSON
400, referenced customer, product, order, and supplier deletes blocked
409 with data intact, unreferenced delete succeeds, self demote, block,
and delete blocked 409, purchase negative quantity 400 with stock
unchanged, valid purchase increments stock and its delete reverses it,
invoice PDF Amount Due 600.00 partial, 0.00 paid, 1000.00 unpaid,
notification ownership 404 and own mark-read succeeds.

Last-admin guard was not live-tested: the database has another active
admin besides the temporary one, and demoting real admins to force the
case would break the do-not-break rule. The guard is code-inspected and
shares the tested self-guard path.

Static checks on Windows: TypeScript same 3 baseline errors, 0 new;
verify-project PASS 0 failures, 0 warnings; UI controls unchanged at
181; no em dash character in changed files.

## Owner review points

1. Deleting a customer, product, supplier, or order that has history is
   now blocked with an explanation. Use block, hide, or cancel instead.
   Hard-delete retention policy is still your Phase 1 decision.
2. Revenue cards now say gross including unpaid. The definition decision
   is still pending for Phase 1; numbers did not change.
3. Temporary passwords appear once after creating a customer or company.
   Save them at that moment; they cannot be shown again.
4. Deferred on purpose: soft delete, list pagination, lead-record
   lifecycle, items validation, untouched-route validation, full session
   revocation. Each is listed above with its phase.
