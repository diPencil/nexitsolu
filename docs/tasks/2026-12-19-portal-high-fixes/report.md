# Portal high fixes and medium wins: report (2026-12-19)

Status: implemented and verified as recorded below, uncommitted on
HEAD 68e2094, awaiting joint owner review and visual check. No
commit, push, schema change, migration, or build in this work.

## 1. Quotations in the customer portal

- New portal section /profile/[username]/quotations with sidebar,
  mobile, and More menu entries, listing quotations issued to the
  account and the customer's own quotation requests, with detail
  expand, PDF download, and accept or reject with confirmation.
- API: GET /api/profile/quotations scopes everything to the
  session user (requests also matched by account email for older
  guest requests). POST /api/profile/quotations/[id]/respond maps
  accept to APPROVED and reject to REJECTED, both terminal, with
  ownership check, valid-until guard on accept, conditional write
  against double submit, admin notification, and activity log.
- Quotation PDF route enforces ownership for customer downloads.
- Runtime: 20 checks in the original run; the admin notification
  assertion lacked a clean run then because of concurrent auth
  work. Rerun cleanly in this task: see evidence.

## 2. Wallet and InstaPay payment verification

- Transfer orders (EWALLET, INSTAPAY) are created with paidAmount 0
  and a [payment-status:PENDING_VERIFICATION] marker in notes, so
  collected revenue excludes them until an admin verifies the
  reference. The claimed amount (full total, or the 30 percent
  deposit for DEPOSIT orders) is validated at checkout but not
  stored as collected.
- Admin verify sets paidAmount to the claimed amount and marks
  [payment-status:PAID] with a verified-at marker; admin reject
  clears the reference, returns the order to UNPAID, and notifies
  the customer. Reject does not cancel the order.
- Checkout, order history, and admin orders show the awaiting
  verification state honestly in EN and AR.
- Runtime: 30 checks plus 4 follow-up checks.

## 3. Password change session revocation

- Changing the password writes an ActivityLog revocation marker;
  other sessions are revoked on their next check, the current
  session continues, and the portal shows a session revoked gate
  instead of data. Runtime: 31 of 31 checks.
- Limit: revocation is checked with a short cache, so in a
  multi-process deployment another process can take up to about
  30 seconds to see the marker. It is not instant everywhere.

## 4. Corporate pending activation

- Self-registered companies start PENDING_VERIFICATION and cannot
  sign in or use company APIs until an admin activates them from
  the companies or customers admin screens (pending filter and
  status action). Admin-created companies remain ACTIVE.
- A pending company is distinct from a blocked account and from a
  password-revoked session: separate status, separate gate copy in
  EN and AR, and password reset does not activate it.

## 5. Medium win: order detail, cancel, payment badge

- Order History cards expand to a detail panel: item lines with
  quantity, unit price, and line total; shipping name, phone,
  city, and address; payment status, method, type, paid amount,
  total, and transaction ID when present. Awaiting verification
  orders show the honest explanation that payment is not
  confirmed yet.
- Cancel button renders only for eligible orders (PENDING with no
  collected payment, mirroring the server rule), with an inline
  confirmation, calling the existing POST /api/orders/[id]/cancel.
  Paid pending orders show a contact-support hint instead. The
  server re-checks ownership, status, and paidAmount, restocks
  exactly once, and notifies the customer.
- Payment status badge (awaiting verification, paid, unpaid) now
  shows in Order History and in Latest Orders on the overview.

## 6. Medium win: notifications bell and list

- New bell in the portal header with unread badge and dropdown
  list (latest 20), mark one as read, mark all as read, and a
  link into the full section. New /profile/[username]/notifications
  section with sidebar and More menu entries lists the latest 50
  with the same read actions. Backend already existed:
  GET and PATCH /api/notifications, session-scoped.

## Verification

- Quotations admin notification rerun cleanly with disposable
  data: accept asserted a QUOTATION_ACCEPTED notification on a
  disposable admin, reject asserted QUOTATION_REJECTED. The run
  also caught double accept returning 200; a terminal-state
  guard was added to the respond route and the rerun passed
  28 of 28, including order cancel, stock restore once,
  paymentStatus values, and notifications list, unread, mark
  one, mark all, isolation, and unauth 401. Cleanup zero.
- Routes all 200 on a temporary port 3002 server (3000 and 3001
  share one .next and answered 500 on API routes during this
  task; home answered 200 on both after the 3002 run, and 3002
  was stopped): /, /login, /register/corporate, /store,
  /store/checkout, /admin/orders, /admin/companies,
  /profile/[username]/quotations, /profile/[username]/orders,
  /profile/[username]/notifications, /nexbot.
- TypeScript exactly 1 baseline error (TS2367 profile overview
  comparison), verify-project PASS with 135 links, UI controls
  TOTAL 1 unchanged, locale parity 1447 and 1447 with zero em
  dash. Detail: [evidence/runtime-tests.txt](evidence/runtime-tests.txt).

## Known limits and owner decisions

- Deposit choice: for DEPOSIT transfer orders, verification
  credits only the 30 percent deposit as paidAmount; the rest
  stays due. This was the implemented choice, recorded here for
  owner confirmation.
- Rejecting a transfer payment does not cancel the order; it
  returns to unpaid and the normal unpaid expiry and customer
  cancel rules apply.
- Password revocation can take up to about 30 seconds to reach
  another process; single-process local behavior is faster.
- Pending company (PENDING_VERIFICATION) is its own state,
  separate from BLOCKED and from session revocation; only an
  admin activation moves it to ACTIVE.
- Visual check pending: no authenticated screenshot pass of the
  new order detail, cancel confirm, bell dropdown, or
  notifications section in EN, AR, light, and dark yet.
- Duplicate dev servers: ports 3000 and 3001 share one .next
  directory and both answered 500 on API routes during this
  task. Verification used a temporary server on port 3002,
  stopped afterwards; home answered 200 on 3000 and 3001 after
  that run, but the shared .next risk remains. The
  owner still needs to stop both stale servers, delete .next,
  and start one clean server.
- No schema change: payment status and revocation remain
  structured markers in existing fields, as documented in
  lib/shared/order-payment.ts and lib/auth/password-changed.ts.
