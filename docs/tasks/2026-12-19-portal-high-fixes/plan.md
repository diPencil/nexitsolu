# Portal high fixes and medium wins (2026-12-19)

## Scope

Four high items delivered by the preceding coordinated work, plus
two medium quick wins and final verification in this task. All work
is uncommitted on HEAD 68e2094. No commit, no push, no schema
change, no migration, no build.

## Items

1. Quotations in the customer portal: page, API, PDF ownership,
   accept and reject.
2. Wallet and InstaPay payment verification: PENDING_VERIFICATION
   markers, admin verify and reject.
3. Password change session revocation through an ActivityLog
   marker.
4. Corporate registration pending activation.
5. Medium win: portal order detail expand, self-cancel for
   eligible orders, payment status badge in order history and
   latest orders.
6. Medium win: notifications bell with unread count and dropdown
   list, full notifications section, mark one or all as read,
   using the existing /api/notifications backend.

## Rules

- Preserve all pre-existing uncommitted work, including concurrent
  heading and shadow edits.
- No em dash anywhere. English docs, EN and AR UI strings.
- Disposable marker data for runtime tests, cleaned up to zero.
- Honest limits recorded in report.md; no live claim beyond the
  checks actually run.
