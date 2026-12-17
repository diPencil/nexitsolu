# Security Hardening — Report (2026-12-17)

Plan: [plan.md](plan.md). Evidence: [evidence/verification.txt](evidence/verification.txt).
Baseline commit before this task: `23c66df` (local only, not pushed).
This task is left **uncommitted** for owner review (40 status entries:
37 tracked files changed/deleted plus 3 new paths).

## Per-risk result

| Risk | Result | What changed |
| --- | --- | --- |
| R-01 setup-admin | Closed | Route deleted. |
| R-02 init-db | Closed | Route deleted. |
| R-03 clean-db | Closed | Route deleted. |
| R-04 admin/stats | Closed | ADMIN session check added; top-customers uses safe-field select. |
| R-05 hardcoded passwords | Closed in code | Bootstrap requires `BOOTSTRAP_ADMIN_PASSWORD` (skips with log otherwise); `create-admin.mjs` requires `ADMIN_PASSWORD` env; admin-created user without password gets a random temporary password returned once to the authenticated admin; guest managed-IT random unknown password; client-bundle literal removed. Rotation still required (below). |
| R-06 prisma fallback | Closed in code | `DATABASE_URL` env only, clear error if unset. No other credential-bearing connection strings found. |
| R-07 Pusher public channels | Closed | All channels private (`private-user-*`, `private-conversation-*`, `private-admin-messages`); new `POST /api/pusher/auth` authorizes owner/participant/ADMIN; placeholder credential fallbacks removed (missing env disables realtime with a log; UI polling fallback remains). |
| R-08 hash leakage | Closed | New `lib/auth/safe-user.ts` `SAFE_USER_SELECT` applied to register, corporate register, profile update, admin customers (GET-by-id/POST/PUT), admin quotations list, admin stats; invoice/quotation PDF+send internal user includes tightened to needed fields. Zero `include: { user: true }` remains. |
| R-09 order tracking | Closed | Session required; only owner or ADMIN; non-owners get 404. Profile tracking flow preserved for logged-in owners. |
| R-10 guest pre-hijacking | Closed | Existing email returns 409 "log in first" and is never attached; new guest account gets a random unknown password, no auto-login; client shows the server message. Logged-in company flow unchanged. |
| R-11 stale JWT | Mitigated | JWT role/status/profile refresh from DB at most every 5 minutes; blocked/deleted users lose role. Full session revocation for customer-scoped routes remains open. |
| R-14 SMTP TLS | Closed, owner-verify | `rejectUnauthorized: false` removed from mail + smtp-test; smtp-test returns no password fragments. If the SMTP server certificate is invalid, mail will fail until the certificate is fixed — owner must verify sending. |
| Debug scripts | Removed | `debug-db.js` (printed DATABASE_URL), `scripts/check-users.ts` (dumped users incl. hashes), `fix-notifications.js` (mutated data), `test-stats.js` (mutated view stats), `check-db.js` (debug listing). `app/api/test-db` also deleted (harmless ok/time, but a debug endpoint with no product use). |

## Behavior / UX changes to know
- Guest managed-IT submitters are no longer auto-logged-in; success screen
  says the team will contact them (existing copy). A guest using an email
  that already has an account gets a clear "log in first" error.
- Admin creating a user with an empty password field now receives a
  one-time `temporaryPassword` in the API response; the current admin UI
  does not display it yet, so set a password in the form until the UI
  surfaces it.
- Order tracking requires login as the order owner (or ADMIN).
- Pusher realtime now requires valid env config and session auth;
  without env config it disables cleanly and polling remains.

## Verification (executed on the project machine, real outputs in evidence)
- Baseline `tsc --noEmit`: 3 pre-existing errors. After: same 3, 0 new.
  (First after-run showed 8 extra errors from stale generated
  `.next/types` for the deleted routes; those generated folders were
  removed and the rerun is clean against baseline.)
- Grep evidence: deleted-route references 0; public Pusher channels 0;
  private channels 26; `rejectUnauthorized: false` 0;
  `include: { user: true }` 0; bcrypt-of-literal 0; password-fallback
  literal 0; credential-bearing connection strings 0 (staged scan).
- `python docs/scripts/verify-project.py`: PASS (see evidence).
- `check-ui-controls.py`: 181 legacy raw controls in 34 files, unchanged.
- `.env` untouched; no build, prisma, or DB command run; no skill code
  executed.
- Runtime test executed 2026-12-17 on the owner machine after owner
  approval (dev server on port 3000, local DB category confirmed without
  printing connection details): **26/26 PASS** — public pages 200, deleted
  dangerous routes 404, admin stats/pusher-auth/order-track/profile
  unauthenticated 401, test-customer register+login with no password/hash
  in any response, customer denied admin stats and foreign Pusher
  channels (403) while own user channel authorized (200), non-owner order
  tracking 404, guest managed-IT with existing email 409 with no session
  cookie, duplicate register 400. Server stopped afterwards (port 3000
  closed), git status unchanged at 40 entries. Full log:
  [evidence/runtime-tests.txt](evidence/runtime-tests.txt). One test
  CUSTOMER account (`security-test-20261217230516@example.invalid`) remains
  in the local DB. Not runtime-tested: admin login, SMTP sending, real
  Pusher message delivery, checkout/order creation, password change.

## Owner credential rotation (required; code removal is not rotation)
Treat every previously hardcoded/exposed secret as compromised if the
system was ever reachable publicly:
1. Reserved admin account password (was resettable via setup-admin and
   had hardcoded defaults in bootstrap/create-admin).
2. Any user/company account created by an admin with an empty password
   (shared default), and any guest managed-IT account (shared known
   password) — reset or disable them.
3. Database credentials, if the removed `prisma.config.ts` fallback
   connection string was ever a real credential.
4. Pusher secret, if public-channel eavesdropping is a concern; also
   confirm `NEXT_PUBLIC_PUSHER_KEY`/`PUSHER_*` env values are set.
5. SMTP password if smtp-test output was ever shared; verify mail sends
   with TLS verification on.
6. Set `BOOTSTRAP_ADMIN_PASSWORD` only if bootstrap is wanted; otherwise
   leave unset (bootstrap skips) or set `SKIP_AUTO_ADMIN_BOOTSTRAP=1`.

## Remaining open
R-11 full session revocation, R-12 rate limiting, R-13 migrations /
db-push build practice, R-15 validation/HTML-injection/Gemini-key-in-URL,
R-16 to R-21 business and quality debt. See the
[workflow risk register](../../workflow.md).
