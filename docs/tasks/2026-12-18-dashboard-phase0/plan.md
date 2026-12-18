# Dashboard Phase 0: Stop the Bleeding (Guards and Visibility)

Owner approval: 2026-12-18. Scope is Phase 0 only from
`docs/tasks/2026-12-18-dashboard-review/02-solutions-report.md`.
Binding condition: do not break anything. Review together at the end.
No commit or push in this task.

## In scope (finding IDs)

Frontend: A-02, A-03, A-19, A-28, A-29, A-43, A-45, A-46, A-49, A-51, A-62.
Backend and data guards: B-01, B-04, B-06, B-07, B-08, B-17, B-18, B-23,
B-24, C-01, C-08, C-15, C-17, C-18 (guard level only).

## Safe defaults (owner decisions still pending)

- No schema changes, no migrations, no `prisma db push`, no build script
  (it runs db push with accept-data-loss), no soft-delete columns.
- Referenced customers, products, suppliers, and orders cannot be
  hard-deleted: the API returns 409 naming reference counts and suggests
  deactivate, block, or hide where an existing status or active field
  allows. Unreferenced records may still be deleted. Any remaining
  cascade runs in one Prisma transaction.
- An admin cannot delete, demote, or block themselves, and cannot demote,
  block, or delete the last active ADMIN. Role and status are allowlisted
  server-side. Provided passwords need at least 8 characters. A blank
  password on admin-create keeps the generated temporary password, now
  shown once in the UI with a copy button, never logged or stored plain.
- One shared admin fetch and mutation helper: non-OK responses surface the
  server error in a toast, modals close only on success, list state is
  always an array with an error state. Visual design unchanged.
- Revenue cards get honest labels only (gross order value including
  unpaid). Numbers do not change in Phase 0; the revenue definition is a
  Phase 1 owner decision.
- Invoice PDF Amount Due equals total minus paidAmount, never negative.
- Purchase create rejects non-positive quantity and negative price.
  Purchase delete reverses stock in a transaction or blocks with 409.
- Malformed input returns 400, not 500, on touched routes. Notification
  mark-read checks ownership. Shipping and category delete and seed
  report the real result. Stored JSON parsing is guarded. Chat loading
  has an error state and a race guard. Settings loading and cancel are
  fixed. Dashboard stats failure shows an error, not silent empty.
- JWT: only safe tightening that cannot lock out legitimate users.
- String-link and seed findings get guards only. No foreign-key schema
  work. Anything needing schema or an owner decision is deferred
  explicitly in the report.

## Verification

- Runtime tests on the local database with disposable marker records only,
  created and cleaned up by the test. No pre-existing record is modified
  or deleted. Temporary admin only if needed, strong random password,
  removed after, never printed.
- TypeScript: same 3 baseline errors, 0 new.
- `docs/scripts/verify-project.py`: PASS, 0 failures, 0 warnings.
- `docs/scripts/check-ui-controls.py`: not worse than 181.
- No em dash character in changed files. Home and admin login return 200.
  Unauthenticated admin API still returns 401.
