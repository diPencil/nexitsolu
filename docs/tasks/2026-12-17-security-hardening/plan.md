# Security Hardening — Plan (2026-12-17)

## Outcome
Close critical risks R-01 to R-07 plus R-08 (password-hash leakage) and
R-10 (guest managed-IT account pre-hijacking) from the
[workflow risk register](../../workflow.md), with R-09, R-11, and R-14
included where a clean, low-risk fix exists. No schema change, no design
change, no behavior change beyond the documented security behavior below.

## Authorization
Owner instruction on 2026-12-17 (Egyptian Arabic): commit locally, no push,
then start fixing the security vulnerabilities. This is explicit owner
approval to remove/neutralize the dangerous legacy endpoints (setup-admin,
init-db, clean-db, test-db) and debug scripts despite the brownfield rule
in [AGENTS.md](../../../AGENTS.md).

## Context snapshot
- Baseline commit `23c66df` (folder reorganization + governance), local
  only, ahead of origin/main by 1, no push.
- Baseline type check on the project machine: exactly 3 pre-existing
  errors (profile dashboard TS2367, sections/tools TS2304,
  activity-log TS2322). Zero new errors allowed.

## Scope
1. Delete public dangerous endpoints: `app/api/setup-admin`,
   `app/api/init-db`, `app/api/clean-db`, `app/api/test-db`.
2. `GET /api/admin/stats`: server-side ADMIN check; safe-field selects.
3. Remove every hardcoded/default password: admin bootstrap requires
   `BOOTSTRAP_ADMIN_PASSWORD`; `create-admin.mjs` requires
   `ADMIN_PASSWORD` env; admin-created users without a supplied password
   get a strong random temporary password returned once to the
   authenticated admin; guest managed-IT accounts get a random unknown
   password and are never auto-logged-in.
4. `prisma.config.ts`: `DATABASE_URL` env only, clear error if unset.
5. Pusher: private channels (`private-user-*`, `private-conversation-*`,
   `private-admin-messages`) with `POST /api/pusher/auth` server
   authorization; no placeholder credential fallbacks.
6. Strip password hashes from every API response (explicit safe selects).
7. Guest managed-IT: existing email is never attached by email alone
   (409, log in first); new guest gets a non-loginable random-password
   account because `ManagedITRequest.userId` is required and no schema
   change is in scope.
8. Delete debug scripts that dump users/hashes, print connection strings,
   or mutate data (`debug-db.js`, `scripts/check-users.ts`,
   `fix-notifications.js`, `test-stats.js`, `check-db.js`).
9. R-09: order tracking requires a session and ownership (or ADMIN);
   non-owners get 404.
10. R-11: JWT role/status/profile refresh from DB at most every 5 minutes.
11. R-14: SMTP TLS verification back on; smtp-test stops returning
    password fragments.

## Out of scope
Rate limiting (R-12), migrations (R-13), money Float, raw UI controls,
business gaps, schema changes (database gate), visual redesign.

## Acceptance criteria
- Deleted routes gone; zero references in app/components/lib.
- Grep evidence: no hardcoded password literals or credential-bearing
  connection strings in app/lib/root scripts; all Pusher channels private.
- `tsc --noEmit` after = same 3 baseline errors, zero new.
- `python docs/scripts/verify-project.py` PASS on the project machine.
- Risk register + delivery record updated; evidence logs in `evidence/`.
- Job 2 left uncommitted for owner review. Credential rotation list in
  report.md (code removal does not rotate exposed secrets).
