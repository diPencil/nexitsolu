# Workflow — Task Lifecycle, Risk Register, Delivery Record

Binding process for every task. Entry point: [AGENTS.md](../AGENTS.md).
Laws: [constitution.md](constitution.md). Modules:
[architecture/modules.md](architecture/modules.md). Design:
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Data: [ERD.md](ERD.md).

## The 6-phase lifecycle (mandatory)

### 1. Define Outcome
Write the goal, scope boundaries, and verifiable acceptance criteria before
touching code. Review the existing code that the task touches. Significant
pricing, financial, permission, migration, or architecture decisions go to
the owner first. For non-trivial tasks, create
`docs/tasks/<task-name>/plan.md` (see [tasks/README.md](tasks/README.md)).

### 2. Context Snapshot
Record git branch, HEAD, and working-tree state; note uncommitted owner work
and preserve it. Read the governing docs for the area (constitution,
modules, design system, ERD as applicable). Never start from assumptions
about files that can be read.

### 3. Incremental Implementation
Small, reviewable slices. One concern per slice. No mass-refactors, no
deleting working code, and no scope expansion without owner approval.
Database changes follow the database gate: migration plus
[ERD.md](ERD.md) update in the same task.

### 4. Verification and Proof
Run the real checks and keep the real output in the task `evidence/` folder:
type check compared to the baseline below, relevant tests, build where
safe, screenshots for UI in EN/AR and light/dark. Never run
`npm run build` against a real database (its `prisma db push
--accept-data-loss` step is a critical risk). Distinguish inspected, staged,
and executed evidence. "Done" without evidence is not accepted.

### 5. QA Checklist
- [ ] Acceptance criteria verified with evidence, not assertion.
- [ ] Security: server-side auth/ownership/role checks, input validation,
      no secret or hash leakage, no new public endpoint without review.
- [ ] UI: design-system controls only (`check-ui-controls.py` no new
      warnings), EN/AR RTL/LTR, light/dark, mobile and desktop widths,
      loading/empty/error states.
- [ ] Data: transactions and idempotency for money/stock writes; ERD
      updated if schema changed.
- [ ] Governance: `python docs/scripts/verify-project.py` passes; risk
      register and delivery record updated.

### 6. Delivery Record
Append an entry to the Delivery Record below and finish
`docs/tasks/<task-name>/report.md`: files changed, commands run, test
results, evidence location, remaining blockers. Report honestly what was
not verified.

## Type-check baseline (2026-12-17)

`tsc --noEmit` on the current tree reports exactly **3 pre-existing
errors** (profile dashboard section comparison TS2367,
`components/sections/tools.tsx` TS2304, `lib/activity/activity-log.ts`
TS2322). New work must introduce **zero** new errors; fixing baseline errors
is welcome inside an approved task and updates this section.

## Risk Register (open risks, from the 2026-12-17 audit)

Governance does not pretend the system is clean. These risks are open until
a delivery record closes them with evidence. Treat critical items as
already compromised if the system was ever publicly deployed; rotate
credentials when closing them.

| ID | Severity | Risk | Evidence (path) | Status |
| --- | --- | --- | --- | --- |
| R-01 | Critical | Public `GET /api/setup-admin` resets the reserved admin password to a hardcoded value and returns credentials | `app/api/setup-admin/route.ts` | Closed 2026-12-17 (route deleted; see tasks/2026-12-17-security-hardening) |
| R-02 | Critical | Public `GET /api/init-db` creates/promotes an arbitrary email to ADMIN with caller-chosen password; runs destructive db push | `app/api/init-db/route.ts` | Closed 2026-12-17 (route deleted) |
| R-03 | Critical | Public `GET /api/clean-db` gated only by a hardcoded query secret deletes most data | `app/api/clean-db/route.ts` | Closed 2026-12-17 (route deleted) |
| R-04 | Critical | `GET /api/admin/stats` has no auth: leaks revenue, customer data, password hashes | `app/api/admin/stats/route.ts` | Closed 2026-12-17 (ADMIN session check + safe selects) |
| R-05 | Critical | Hardcoded default passwords: production admin bootstrap fallback, local create-admin script, admin-created users, guest managed-IT accounts (also present in client bundle) | `lib/auth/ensure-default-admin.ts`, `create-admin.mjs`, `app/api/admin/customers/route.ts`, `app/services/managed-it/` | Closed 2026-12-17 (no hardcoded/default passwords in code; rotation still required, see task report) |
| R-06 | Critical | Fallback MySQL connection string with embedded credentials | `prisma.config.ts` | Closed 2026-12-17 (env-only DATABASE_URL; rotation still required if fallback was real) |
| R-07 | Critical | Pusher public channels including fixed `admin-messages`: anyone with the public key can eavesdrop support messages | `lib/messaging/pusher.ts`, `app/api/messages/route.ts` | Closed 2026-12-17 (private channels + /api/pusher/auth) |
| R-08 | High | Password hashes returned in API responses (register, corporate register, profile update, admin customers/quotations) | `app/api/register/`, `app/api/corporate/register/`, `app/api/profile/update/`, `app/api/admin/customers/`, `app/api/admin/quotations/` | Closed 2026-12-17 (SAFE_USER_SELECT everywhere user objects return) |
| R-09 | High | Public order tracking by enumerable sequential order number leaks name/phone/address/payment data | `app/api/orders/track/[id]/route.ts`, `app/api/orders/route.ts` | Closed 2026-12-17 (session + ownership required, 404 for non-owners) |
| R-10 | High | Guest managed-IT submission creates accounts with a shared known password / attaches to existing accounts by email (pre-hijacking) | `app/api/managed-it/route.ts` | Closed 2026-12-17 (no attach-by-email; random unknown guest password; no auto-login) |
| R-11 | High | Stale JWT authorization: blocked or demoted users keep access until token expiry (up to 30 days) | `lib/auth/auth.ts` | Mitigated 2026-12-17 (JWT role/status refresh every 5 min; blocked users lose role, full session revocation still open) |
| R-12 | High | No rate limiting anywhere (login, public forms, AI chat cost abuse) | whole `app/api/` | Open |
| R-13 | High | Build runs `prisma db push --accept-data-loss`; no migrations; SQLite/LibSQL remnants vs MySQL runtime | `package.json`, `prisma/`, `lib/db/` | Open |
| R-14 | Medium | SMTP TLS verification disabled; smtp-test endpoint exposes mail config details | `lib/messaging/mail.ts`, `app/api/admin/smtp-test/route.ts` | Closed 2026-12-17 (TLS verification on; smtp-test returns no password data; owner must verify SMTP cert) |
| R-15 | Medium | Validation gaps: zod unused, unvalidated statuses/ratings/amounts, mass assignment in admin quotation PATCH, HTML injection into emails, Gemini key in URL | `app/api/`, `lib/messaging/mail.ts`, `app/api/ai/chat/` | Open |
| R-16 | Medium | Quotation requests from the website are stored but never read by any admin page (lost leads); no quotation-to-invoice or order-to-invoice conversion | `app/api/quotations/request/`, `app/admin/quotations/` | Open |
| R-17 | Medium | Subscriptions are manual records: no billing, renewal, or expiry automation; dashboard revenue includes unpaid PENDING orders | `app/admin/subscriptions/`, `app/api/admin/stats/route.ts` | Open |
| R-18 | Medium | Dual inconsistent checkout paths; manual payment to a hardcoded phone number; client-sent money figures (server re-pricing exists for orders) | `app/store/cart/`, `app/store/checkout/` | Open |
| R-19 | Medium | Broken links (mobile menu, home About, 3 of 6 it-accelerators cards 404), missing i18n keys rendering raw, inconsistent marketing numbers and domains | `components/layout/`, `app/page.tsx`, `locales/` | Open |
| R-20 | Medium | No tests, no CI, `ignoreBuildErrors`, 3 baseline tsc errors, `framer-motion` not a direct dependency, money stored as Float | `package.json`, `next.config.mjs`, `prisma/schema.prisma` | Open |
| R-21 | Low | Dead controls and duplication: footer newsletter, hosting Activate buttons, favorites vs wishlist duplication, ~31 copy-paste service pages, 41 unused ui primitives kept by decision | `components/layout/footer.tsx`, `app/services/hosting-vps/`, `components/ui/` | Open |

## Delivery Record

### 2026-12-17 — Full project audit (read-only)
- Scope: entire repository read (public frontend, admin, API, data model,
  integrations, security). No code changed.
- Findings: real DB-backed hybrid B2B/B2C system; critical security risks
  R-01 to R-13 recorded above; business gaps R-16 to R-19.
- Evidence: audit report kept with the task records; baseline tsc = 3
  pre-existing errors.

### 2026-12-17 — Folder reorganization (lib / components / ui)
- Moved 96 files into categorized folders (`lib/{activity,ai,auth,cart,db,
  i18n,messaging,shared,subscriptions}`,
  `components/{cart,chat,feedback,layout,profile,providers,sections,types,
  ui/{actions,data-display,feedback,forms,hooks,layout,navigation,
  overlays}}`) via git renames; updated imports in 159 files (616 lines,
  import paths only). No logic, design, or content changes; no deletions
  (41 unused ui primitives kept deliberately).
- Verification: zero old import specifiers remain; `tsc --noEmit` after =
  same 3 baseline errors, 0 new; `.env` untouched. Uncommitted at delivery,
  awaiting owner review.

### 2026-12-17 — Governance foundation
- Added [AGENTS.md](../AGENTS.md), [README.md](../README.md), and the
  `docs/` governance set (constitution, project guide, modules, design
  system, ERD, workflow, tooling/skills, scripts, tasks/evidence).
- External agent skills: five repositories cloned and pinned in
  [tooling/skills.lock.json](tooling/skills.lock.json). Vendoring was
  initially held for owner approval (executable external content, one
  repository 208 MB); the owner approved vendoring all five on 2026-12-17
  and they were cloned into `.agents/skills/` the same day, every HEAD
  verified against its pin. No bundled skill code was executed.
  See [tooling/skills.md](tooling/skills.md) and the task report in
  [tasks/2026-12-17-governance-foundation/report.md](tasks/2026-12-17-governance-foundation/report.md).
- Verification results are recorded in the task report and evidence log.

### 2026-12-17 — Baseline commit
- Committed folder reorganization + governance foundation locally as
  `23c66df` (273 files: 96 renames, 160 modified, 17 added; `.agents/skills`
  gitignored, pins in tooling/skills.lock.json). Not pushed; local main is
  ahead of origin/main by 1 at owner instruction.

### 2026-12-17 — Security hardening (R-01 to R-11, R-14)
- Deleted public setup-admin/init-db/clean-db/test-db endpoints and debug
  scripts; admin stats now requires ADMIN; all hardcoded/default passwords
  removed; prisma config is env-only; Pusher moved to private channels with
  server authorization; password hashes stripped from API responses; guest
  managed-IT can no longer pre-hijack accounts; order tracking requires
  ownership; JWT role/status refreshes every 5 minutes; SMTP TLS
  verification restored.
- Full detail, verification evidence, and the owner credential-rotation
  list: [tasks/2026-12-17-security-hardening/report.md](tasks/2026-12-17-security-hardening/report.md).
- Left uncommitted for owner review.
