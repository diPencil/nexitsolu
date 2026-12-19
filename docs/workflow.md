# Workflow, Task Lifecycle, Risk Register, Delivery Record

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
`npm run build` against a real database. Since Phase 3 the build
script no longer touches the database at all (the old `prisma db
push --accept-data-loss` step was removed); migrations remain
owner-gated and are never part of a build. Distinguish inspected, staged,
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

## Type-check baseline (updated 2026-12-18, R3)

`tsc --noEmit` on the current tree reports exactly **1 pre-existing
error** (profile dashboard section comparison TS2367). The original
3-error baseline from 2026-12-17 shrank during the re-review fixes:
the dead `components/sections/tools.tsx` was deleted in R3, the
`lib/activity/activity-log.ts` error cleared with dependency updates,
and a profile `useState` typing error was fixed. New work must
introduce **zero** new errors; fixing the last baseline error is
welcome inside an approved task and would allow removing
`typescript.ignoreBuildErrors`.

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
| R-07 | Critical | Pusher public channels including fixed `admin-messages`: anyone with the public key can eavesdrop support messages | `lib/messaging/pusher-server.ts`, `lib/messaging/pusher-client.ts`, `app/api/messages/route.ts` | Closed 2026-12-17 (private channels + /api/pusher/auth) |
| R-08 | High | Password hashes returned in API responses (register, corporate register, profile update, admin customers/quotations) | `app/api/register/`, `app/api/corporate/register/`, `app/api/profile/update/`, `app/api/admin/customers/`, `app/api/admin/quotations/` | Closed 2026-12-17 (SAFE_USER_SELECT everywhere user objects return) |
| R-09 | High | Public order tracking by enumerable sequential order number leaks name/phone/address/payment data | `app/api/orders/track/[id]/route.ts`, `app/api/orders/route.ts` | Closed 2026-12-17 (session + ownership required, 404 for non-owners) |
| R-10 | High | Guest managed-IT submission creates accounts with a shared known password / attaches to existing accounts by email (pre-hijacking) | `app/api/managed-it/route.ts` | Closed 2026-12-17 (no attach-by-email; random unknown guest password; no auto-login) |
| R-11 | High | Stale JWT authorization: blocked or demoted users keep access until token expiry (up to 30 days) | `lib/auth/auth.ts` | Mitigated 2026-12-17 (JWT role/status refresh every 5 min; blocked users lose role, full session revocation still open) |
| R-12 | High | No rate limiting anywhere (login, public forms, AI chat cost abuse) | whole `app/api/` | Mitigated 2026-12-18 Phase 3 (in-memory limits on login failures, public forms, register, AI chat; single-process only, shared store still open for multi-instance) |
| R-13 | High | Build runs `prisma db push --accept-data-loss`; no migrations; SQLite/LibSQL remnants vs MySQL runtime | `package.json`, `prisma/`, `lib/db/` | Partially mitigated 2026-12-18 (build and server start no longer run db push; SQLite and LibSQL remnants removed in R3; migrations baseline remains Phase 4, plan written) |
| R-14 | Medium | SMTP TLS verification disabled; smtp-test endpoint exposes mail config details | `lib/messaging/mail.ts`, `app/api/admin/smtp-test/route.ts` | Closed 2026-12-17 (TLS verification on; smtp-test returns no password data; owner must verify SMTP cert) |
| R-15 | Medium | Validation gaps: zod unused, unvalidated statuses/ratings/amounts, mass assignment in admin quotation PATCH, HTML injection into emails, Gemini key in URL | `app/api/`, `lib/messaging/mail.ts`, `app/api/ai/chat/` | Mitigated 2026-12-18 (zod allowlists and field errors across admin and customer routes through R2 and R3; Gemini key moved to a header in R0; product, review, and cart validation completed in R3) |
| R-16 | Medium | Quotation requests from the website are stored but never read by any admin page (lost leads); no quotation-to-invoice or order-to-invoice conversion | `app/api/quotations/request/`, `app/admin/quotations/` | Closed 2026-12-18 Phase 2 (lead surface, badge, notification, request to quotation to invoice to order conversion) |
| R-17 | Medium | Subscriptions are manual records: no billing, renewal, or expiry automation; dashboard revenue includes unpaid PENDING orders | `app/admin/subscriptions/`, `app/api/admin/stats/route.ts` | Partially mitigated 2026-12-18 (revenue is collected only; renewal and expiry on read; automated billing needs owner decision) |
| R-18 | Medium | Dual inconsistent checkout paths; manual payment to a hardcoded phone number; client-sent money figures (server re-pricing exists for orders) | `app/store/cart/`, `app/store/checkout/` | Partially mitigated 2026-12-18 Phase 2 (single checkout path, idempotency key, honest cash on delivery; manual payment flow unchanged) |
| R-19 | Medium | Broken links (mobile menu, home About, 3 of 6 it-accelerators cards 404), missing i18n keys rendering raw, inconsistent marketing numbers and domains | `components/layout/`, `app/page.tsx`, `locales/` | Partially mitigated 2026-12-18 Phase 5 (missing i18n keys added, EN and AR key sets identical; broken links and marketing numbers still need a separate content pass) |
| R-20 | Medium | No tests, no CI, `ignoreBuildErrors`, 1 baseline tsc error, money stored as Float | `package.json`, `next.config.mjs`, `prisma/schema.prisma` | Partially mitigated 2026-12-18 (framer-motion is a direct dependency, lint and typecheck scripts run, baseline down to 1 error; tests, CI, Decimal money remain Phase 4 and owner decisions) |
| R-21 | Low | Dead controls and duplication: footer newsletter, hosting Activate buttons, favorites vs wishlist duplication, ~31 copy-paste service pages, 41 unused ui primitives kept by decision | `components/layout/footer.tsx`, `app/services/hosting-vps/`, `components/ui/` | Partially mitigated 2026-12-18 Phase 5 (admin dead controls wired or made honest; footer newsletter, hosting Activate, favorites vs wishlist, and service page duplication remain) |

## Delivery Record

### 2026-12-17, Full project audit (read-only)
- Scope: entire repository read (public frontend, admin, API, data model,
  integrations, security). No code changed.
- Findings: real DB-backed hybrid B2B/B2C system; critical security risks
  R-01 to R-13 recorded above; business gaps R-16 to R-19.
- Evidence: audit report kept with the task records; baseline tsc = 3
  pre-existing errors.

### 2026-12-17, Folder reorganization (lib / components / ui)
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

### 2026-12-17, Governance foundation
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

### 2026-12-17, Baseline commit
- Committed folder reorganization + governance foundation locally as
  `23c66df` (273 files: 96 renames, 160 modified, 17 added; `.agents/skills`
  gitignored, pins in tooling/skills.lock.json). Not pushed; local main is
  ahead of origin/main by 1 at owner instruction.

### 2026-12-17, Security hardening (R-01 to R-11, R-14)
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

### 2026-12-18, Home hero redesign
- Replaced the Spline and SVG-lines home hero with a full-bleed NexIT blue
  field hero (`components/sections/hero.tsx`): bottom-aligned headline and
  paragraph/CTA columns, slow drifting horizontal light streaks, existing
  copy and destinations, EN/AR RTL mirroring, reduced-motion support.
- Detail and evidence:
  [tasks/2026-12-18-hero-redesign/report.md](tasks/2026-12-18-hero-redesign/report.md).
- Left uncommitted for owner review, together with the em dash removal.

### 2026-12-18, Pylon home hero adaptation
- Adapted the selected two-action reference with an original animated light texture and bilingual responsive layout. Preserved shared navigation and routes.
- [Report and evidence](tasks/2026-12-18-pylon-hero/report.md). TypeScript remains at three baseline errors and the control scan reports 181 existing controls.

### 2026-12-18, Home hero motion, brand and height
- Applied the Pylon video locally with NexIT blue, reduced decorative height and retained a static reduced-motion fallback. Verify video rights before publishing.
- [Report and evidence](tasks/2026-12-18-hero-motion/report.md).

### 2026-12-18, Shared primary button
- Integrated the supplied Uiverse style in the default Button and existing primary links and buttons. Scoped animation, Arabic mirroring, reduced motion and distinct secondary and icon actions.
- [Report and evidence](tasks/2026-12-18-primary-button/report.md). Original hover color has a small-text contrast limitation.

### 2026-12-18, Dashboard Phase 0 guards and visibility
- Implemented Phase 0 only from the dashboard review solutions report:
  referenced-record delete guards with 409 reference counts (customers,
  products, suppliers, orders, categories, shipping zones, subscription
  plans and services), self and last-admin guards, role and status
  allowlists, password minimum length, one-time temporary password shown
  in the admin UI, shared admin fetch helper so failures surface as
  toasts and modals close only on success, array-guarded list loads,
  honest gross revenue labels, invoice PDF Amount Due corrected,
  purchase quantity validation and stock reversal on delete,
  notification ownership, malformed input returns 400 on touched routes,
  seed endpoints report real created and skipped counts.
- No schema change, no migration, no number changes. Runtime tested
  33/33 with disposable marker records, cleaned up after. TypeScript
  remains at the 3 baseline errors, verify-project PASS, UI controls
  unchanged at 181.
- Detail and evidence:
  [tasks/2026-12-18-dashboard-phase0/report.md](tasks/2026-12-18-dashboard-phase0/report.md).
- Risk register: R-15 partially mitigated on touched admin routes only,
  still Open. R-16 to R-21 unchanged. Left uncommitted for joint owner
  review.

### 2026-12-18, Dashboard Phase 1 money and status integrity
- Implemented Phase 1 from the dashboard review solutions report with
  owner defaults pending joint review: revenue is collected only
  (paidAmount on non-cancelled orders, PAID unlinked invoices, and
  subscription amounts, each labeled, booked gross separate, product
  revenue aligned to collected), server-recomputed invoice and
  quotation totals from line items with negative or inconsistent
  money rejected, quotation and invoice PATCH allowlists, PAID and
  CANCELLED invoices and APPROVED quotations locked for edit and
  delete, shared status allowlists and transition tables per entity
  enforced server-side with terminal states locked and illegal jumps
  returning 409, restock on order cancel exactly once, closedAt on
  ticket close, single notifications, cash on delivery paidAmount
  honest until delivery, purchase pay-later correction, order UI
  offering only legal next statuses, send guards and email escaping.
- Revenue on the current local database moves from 0 EGP under the
  old gross order-total definition to 181548 EGP collected, because
  paid invoices and subscriptions now count. Read-only data report in
  the task evidence; one pre-existing purchase has amountPaid above
  its total and was left untouched.
- No schema change, no migration, no pre-existing record modified.
  Runtime tested 61/61 with disposable marker records, cleaned up
  after. TypeScript remains at the 3 baseline errors, verify-project
  PASS, UI controls unchanged at 181.
- Detail and evidence:
  [tasks/2026-12-18-dashboard-phase1/report.md](tasks/2026-12-18-dashboard-phase1/report.md).
- Risk register: R-15 further mitigated (mass assignment and status
  and money validation on the Phase 1 routes), still Open for the
  remaining routes. R-17 partially mitigated: dashboard revenue no
  longer includes unpaid orders; subscription billing automation
  remains open. R-16 and R-18 to R-21 unchanged. Left uncommitted
  for joint owner review.

### 2026-12-18, Dashboard Phase 2 leads, conversion, workflows
- Implemented Phase 2 from the dashboard review solutions report
  with owner defaults pending joint review: QuotationRequest admin
  surface with sidebar badge, stats counts, and admin notification
  on new lead; request to quotation and quotation to invoice
  conversion with double-conversion and double-billing guards using
  existing fields only (notes markers, no schema change, real
  foreign keys deferred to the Phase 4 schema gate); invoice and
  order linking guarded on the existing relation; subscription
  renewal extending from max(today, current endDate) with expiry
  enforced on read as EXPIRED and the reactivate UI asking duration
  months; review workflow where admin cannot rewrite text or
  rating; closed ticket reply rules for admin and customer; single
  checkout path through the checkout page with an idempotency key
  and honest cash on delivery state; managed IT, contact, and tech
  support history delete guards; middleware admin gate with the
  public shipping zones GET exception; SMTP test POST only, verify
  only, throttled, no provider detail; image URL validation and
  fallbacks; bounded notifications with customer read endpoint.
- Partial, with reasons in the task report: A-65 and A-69 outside
  touched surfaces, C-22 customer notification UI and retention,
  C-26 image storage lifecycle, contact reply by email pending the
  SMTP provider decision.
- No schema change, no migration, no build, no pre-existing record
  modified or deleted, no real email sent. Runtime tested 76/76
  with disposable marker records, cleaned up after, temporary
  admin deleted. TypeScript remains at the 3 baseline errors,
  verify-project PASS, UI controls 179 against the 181 baseline.
- Detail and evidence:
  [tasks/2026-12-18-dashboard-phase2/report.md](tasks/2026-12-18-dashboard-phase2/report.md).
- Left uncommitted for joint owner review.

### 2026-12-18, Dashboard Phase 3 validation, scale, safety nets
- Implemented Phase 3 from the dashboard review solutions report:
  zod allowlist schemas with field errors on admin mutation
  routes and touched public forms, killing remaining mass
  assignment; server pagination and search with total counts and
  whole-list summaries on admin lists, frontend and backend
  together, legacy bare arrays bounded at 500 for pickers;
  unique server numbering for orders, tickets, invoices, and
  quotations issued in transaction with activity-log issuance
  records so deleted numbers are not reused; in-memory rate
  limiting for login failures, public forms, register, and AI
  chat with EN/AR 429 messages; shared requireAdmin across admin
  routes with the public shipping GET exception kept; activity
  logging completed for money, status, delete, and conversion
  actions; top-customer ranking excludes cancelled orders;
  customers pagination closes the B-08 partial.
- Build script safety: `prisma db push --accept-data-loss` was
  removed, build is now `prisma generate && next build` and no
  longer touches the database. The build was not run. Phase 4
  remains owner-gated per step: Prisma migrations replace db
  push, SQLite remnants removed, sequence table for numbering,
  shared rate-limit store if multi-instance, Decimal money with
  currency, status enums, indexes and unique constraints after
  data cleanup, ERD updated in the same task.
- No schema change, no migration, no build, no pre-existing
  record modified or deleted, no real email sent. Runtime tested
  50/50 with disposable marker records, cleaned up after with
  zero leftovers verified, temporary admin deleted. TypeScript
  remains at the 3 baseline errors, verify-project PASS, UI
  controls unchanged at 179, home 200.
- Detail and evidence:
  [tasks/2026-12-18-dashboard-phase3/report.md](tasks/2026-12-18-dashboard-phase3/report.md).
- Risk register: R-12 mitigated in-memory, shared store open;
  R-13 partially mitigated, migrations and remnants Phase 4;
  R-15 mitigated for admin and touched public routes.
- Left uncommitted for joint owner review.

### 2026-12-18, Dashboard Phase 5 UX, i18n, accessibility, and final consolidation
- Implemented Phase 5 from the dashboard review solutions report:
  every admin raw input, select, textarea, button, and label moved
  to design-system components with the exact approved classes
  preserved through bare variants and a NativeSelect wrapper, so
  the look is unchanged; labels associated with htmlFor, icon-only
  buttons named bilingually, focus visible, hover-only actions
  reachable by touch and keyboard; missing i18n keys added and
  the English and Arabic locale key sets made identical;
  hardcoded admin strings, EGP, and status labels localized
  through one shared label module; settings language card wired
  and notification card and admin badges made honest; tech support
  reopen, close from pending, and phone, WhatsApp, and email
  contact links; product analytics numbers corrected or labelled;
  shared dialog semantics with Escape, initial focus, and
  double-confirm guard, dialog role on page modal overlays;
  duplicate mobile theme toggle fixed, admin layout DOM mutation
  removed, sidebar starts closed on mobile; A-65 and A-69
  partials completed in admin.
- Final consolidation:
  [tasks/2026-12-18-dashboard-fixes-summary.md](tasks/2026-12-18-dashboard-fixes-summary.md)
  maps all 128 findings to 88 fixed, 34 partial, and 6 deferred
  with phase and reason, and carries the written Phase 4 schema
  plan with owner gates. No schema change was made.
- No schema change, no migration, no build, no pre-existing
  record modified or deleted, no real email sent. Verification
  and evidence in
  [tasks/2026-12-18-dashboard-phase5/report.md](tasks/2026-12-18-dashboard-phase5/report.md).
- Risk register final states: R-11 mitigated, full revocation
  open; R-12 mitigated in-memory, shared store open; R-13
  partially mitigated, migrations Phase 4; R-15 mitigated for
  admin and touched public routes; R-16 closed; R-17, R-18,
  R-19, and R-21 partially mitigated with remainders named;
  R-20 still open (tests, CI, Float money Phase 4).
- Left uncommitted for joint owner review.

### 2026-12-18, End-to-end service ordering
- Implemented service ordering: new /services index for all 6
  categories and 31 detail services from one shared catalog
  (lib/shared/service-catalog.ts), Request This Service hero
  call to action on every category and detail page, card-level
  request links, hosting plan buttons preselecting the plan,
  Managed IT embedded form preserved with consistency links.
- Quotation request form rebuilt on design-system controls:
  service and plan preselection, grouped localized select of
  every category and detail, phone input, optional company,
  budget, and timeline, honeypot, logged-in prefill, error
  surfacing, double-submit guard, success reference id. The
  API composes the stored service label and structured
  message server-side, rejects honeypot and unknown slugs,
  deduplicates identical resubmissions inside two minutes,
  and names the service in the admin notification. Leads
  reach admin quotation requests searchable by service,
  counted in the PENDING badge, and convert into quotations
  carrying the service line.
- Fixed three it-accelerators card routes, missing
  accelerator title keys in both locales, mobile menu case
  studies and tech insights links, the contact form anchor,
  the orphan digital design page, and the dead footer
  newsletter, now wired to the contact endpoint with subject
  Newsletter.
- No schema change, no migration, no build, no commit, no
  push. Runtime tested 57/57 on the local database with
  disposable marker records, cleaned up with zero leftovers
  verified, temporary admin deleted, test harness removed.
  TypeScript remains at the 3 baseline errors, verify-project
  PASS, UI controls 43 against the 49 baseline, locale parity
  1171 keys each, em dash scan clean.
- Detail and evidence:
  [tasks/2026-12-18-service-ordering/report.md](tasks/2026-12-18-service-ordering/report.md).
- Left uncommitted for owner review. Email delivery remains
  unverified and best effort; guest conversion still needs an
  existing customer account.

### 2026-12-18, NexBot local-first answers and supervised learning
- 81 bilingual intents (44 FAQ, 31 detail services, 6 categories)
  from the shared service catalog and real site facts, Arabic and
  English normalization matcher with confidence, dynamic database
  answers for subscription plans and store categories, Gemini as
  fallback only under the re-review caps, AI answer cache, and
  suggestion chips initially and after answers.
- Supervised learning without schema change: fallback questions
  logged PII-stripped in ActivityLog, admin NexBot learning page
  with stats and approve or dismiss, approved answers served
  locally. Runtime verified 16/16 known questions local with zero
  Gemini calls, unknown logged, approved, repeat answered approved,
  marker data cleaned. Provider error path verified; successful
  provider answer not proven in this environment.
- Detail: [tasks/2026-12-18-nexbot-local-first/report.md](tasks/2026-12-18-nexbot-local-first/report.md).
  Left uncommitted for joint owner review.

### 2026-12-18, Curved public header
- Joined the topbar and navbar with mirrored S curves and a shared scroll state. Preserved the existing menu actions and separate profile header.
- [Report and evidence](tasks/2026-12-18-curved-header/report.md).

### 2026-12-18, Re-review fixes R0 to R3 and final consolidation

- All 70 findings from the 2026-12-18 full re-review were
  worked phase by phase under owner approval: R0 urgent
  (framework out of the React2Shell range, internal secret
  origin, guest account claiming and password recovery, unpaid
  order expiry, checkout races, NexBot budget, owner gates),
  R1 correctness (Buy Now, support threads, company deep
  links, zero stock, metadata and one domain, subscription
  payment ledger), R2 product polish (sitemap and robots,
  assets, boundaries, labels and keyboard behaviour, images,
  portal and checkout honesty, reviews, NexBot feedback,
  backend validation, rate limits, security headers, lint),
  and R3 data and platform (mobile account entry, skip link
  and single main landmark, reduced motion, portal invoice
  print, dead code deletion, bounded non-admin lists and
  numbering without whole-table scans, SQLite and LibSQL
  removal with a complete env template, maintenance endpoint
  for an external scheduler, verified-purchase reviews, mail
  single-attempt transport, login timing and case handling,
  product and cart validation, database health check, revenue
  double-count warning, status vocabulary alignment, invoice
  paid and due split, seeded-once services, read-only orphan
  and retention report).
- Final status: 57 fixed, 13 partially fixed with named
  remainders, 0 deferred outright. Every remainder is an
  owner decision, a Phase 4 schema item, or a named future
  refactor. The written Phase 4 plan (migration baseline with
  backup and rehearsal, unique constraints, foreign keys,
  Decimal money and currency, payment table, enums, soft
  delete and retention, indexes, sequence table, admin MFA)
  is in
  [tasks/2026-12-18-rereview-fixes/phase4-schema-plan.md](tasks/2026-12-18-rereview-fixes/phase4-schema-plan.md)
  and was not executed.
- Dependency audit: 30 vulnerabilities after the framework
  upgrade, 29 after LibSQL removal, 7 after npm audit fix
  without --force, lockfile only, no major upgrades. The
  remaining 7 need breaking majors (next 16, nodemailer 10,
  zod 4, prisma chain) and are owner decisions. Lint remains
  at the 674 pre-existing problems, not mass-fixed.
- No schema change, migration, db push, build, commit, or
  push in any phase. Runtime checks: R0 65, R1 78, R2 45,
  R3 78, total 266 on disposable marker records, cleaned up
  with zero leftovers, temporary admins deleted, harnesses
  removed, no real email sent. TypeScript is down to 1
  baseline error with zero new, verify-project PASS,
  UI controls TOTAL 1 and 0 admin, locale parity exact.
- Detail and evidence:
  [tasks/2026-12-18-rereview-fixes/report.md](tasks/2026-12-18-rereview-fixes/report.md).
- Left uncommitted for joint owner review, with owner actions
  listed in the report: fresh dev server on port 3000,
  ACTIVITY_LOG_INTERNAL_SECRET, NEXTAUTH_URL, GEMINI_MODEL,
  MAINTENANCE_SECRET and scheduler, SMTP verification,
  credential rotation, revenue definition, HSTS HTTPS
  confirmation, home metrics evidence, Phase 4 decisions,
  and breaking dependency upgrades.

### 2026-12-18, NexBot knowledge base expansion

- Owner asked for very large bot data covering every customer
  question. Intents grew 81 to 430: 139 new hand written customer
  FAQs, 186 deep per-service intents (31 services x includes,
  audience, process, timeline, pricing, after delivery), and 24
  per-category intents, EN and AR with Egyptian dialect phrasing,
  3,809 keywords total. Real site facts only; scope-dependent
  answers route to a free quotation request.
- Matcher gained an inverted token index with prefix buckets,
  about 4.6 ms per question at full size. Admin learning and
  stats unchanged. No schema, migration, build, commit, or push.
- Verification: keyword sweep 3,809 of 3,809 own-intent matches,
  all suggestion chips match, 191 of 191 paraphrases local,
  gibberish fallback intact. Detail:
  [tasks/2026-12-18-nexbot-kb-expansion/report.md](tasks/2026-12-18-nexbot-kb-expansion/report.md).

### 2026-12-18, NexBot answer accuracy and follow-up questions
- Added 52 bilingual answers, service-specific follow-ups and stricter approved matching. Guarded learning transitions and separated contextual answers from shared AI cache entries.
- [Report and evidence](tasks/2026-12-18-nexbot-answer-accuracy/report.md). Route tests used isolated data. No live customer records or deployment.

### 2026-12-18, Responsive services directory
- Replaced crowded index cards with category selection and direct quote rows. Verified 37 paired destinations in both locales and themes. [Report and evidence](tasks/2026-12-18-services-directory/report.md).

### 2026-12-18, Sticky services sidebar
- Verified sticky positioning and grid containment on the services index. [Report and evidence](tasks/2026-12-18-sticky-services/report.md).

### 2026-12-18, Support chat opening
- Fixed clipped dialog controls, guest content placement and missing translations. [Report and evidence](tasks/2026-12-18-chat-opening/report.md).

### 2026-12-19, Chat greeting
- Restored the greeting after chat close while respecting explicit dismissal. [Report and evidence](tasks/2026-12-19-chat-teaser/report.md).

### 2026-12-19, Infrastructure button consistency
- Adopted the shared primary button for collapsed infrastructure cards. [Report and evidence](tasks/2026-12-19-infrastructure-button/report.md).

### 2026-12-19, Primary button arrows
- Removed duplicate icons from five primary actions. [Report and evidence](tasks/2026-12-19-primary-arrow-cleanup/report.md).

### 2026-12-19, Portal high fixes and medium wins

- Quotations in the customer portal (list, detail, PDF
  ownership, accept and reject with admin notification), wallet
  and InstaPay payment verification (PENDING_VERIFICATION
  markers, admin verify and reject, reject returns the order to
  unpaid without cancelling it), password change session
  revocation through an ActivityLog marker (up to about 30
  seconds across processes), and corporate registration pending
  activation as its own state, separate from blocked and
  session-revoked accounts.
- Medium wins: order detail expand and self-cancel for eligible
  unpaid PENDING orders with inline confirmation, payment
  status badge in Order History and Latest Orders, and a
  notifications bell with unread count, dropdown list, full
  notifications section, and mark one or all as read on the
  existing /api/notifications backend.
- Verification: quotations admin notification rerun cleanly,
  28 of 28 disposable runtime checks with zero cleanup
  leftovers (double accept guard added after the first run),
  routes 200 on a temporary port 3002 server, TypeScript
  exactly 1 baseline error, verify-project PASS, UI controls
  TOTAL 1, locale parity 1447 and 1447. No commit, push,
  schema change, migration, or build; visual check and the
  duplicate dev server cleanup remain owner items.
- Detail and evidence:
  [tasks/2026-12-19-portal-high-fixes/report.md](tasks/2026-12-19-portal-high-fixes/report.md).

### 2026-12-19, Checkout Internal Server Error fix

- Production checkout failed with 500 for COD full and InstaPay
  deposit while catalogue and shipping reads worked. Local
  disposable reproduction passed both methods, so the fatal
  dependency was isolated to the order transaction: numbering
  read and wrote its ActivityLog issuance ledger inside the
  transaction, the only ActivityLog use that could fail a
  customer flow. A missing or drifted production ActivityLog
  table (P2021 or P2022) therefore failed every checkout.
- Fix: issuance ledger fail-safe for schema drift with live
  number fallback, sequential in-transaction numbering queries,
  lazy unpaid expiry best effort, post-commit side effects
  guarded, one retry on transaction timeout, data conflicts
  return 409, and order failures log and return the Prisma
  code. No payment semantics, schema, migration, or db push.
- Verification: disposable orders 12 of 12 (both methods,
  payment states, stock, revenue exclusion, validation 400s,
  cleanup zero) on the contaminated duplicate-server port 3000,
  numbering fake-transaction tests 6 of 6, routes 200,
  TypeScript exactly 1 baseline error, verify-project PASS.
  Production not verified; owner pushes and deploys.
- Detail and evidence:
  [tasks/2026-12-19-checkout-500-fix/report.md](tasks/2026-12-19-checkout-500-fix/report.md).

### 2026-12-19, Mobile navigation curves and menu
- Adjusted the phone header proportions and consolidated the mobile menu into one scrollable dialog. [Report and evidence](tasks/2026-12-19-mobile-nav/report.md).

### 2026-12-19, Checkout collation fix

- The production log after deploying 2d10a8d proved the real
  checkout failure: MySQL error 1267, illegal mix of collations
  utf8mb4_unicode_ci and utf8mb4_bin for operation like. The
  checkout idempotency contains and numbering startsWith are
  LIKE queries, and the production connection collation differs
  from the column collation. The bootstrap password warning in
  the same log is intended and harmless.
- Fix: connection collation pinned to utf8mb4_unicode_ci in
  code; checkout, payment, and conversion marker searches and
  order, ticket, invoice, and quotation numbering compare as
  BINARY, so they cannot clash on collation; shipping zone
  references match the parsed list without a LIKE prefilter.
  No schema, migration, or payment semantics change.
- Verification: collation simulation reproduces 1267 and proves
  the binary forms; disposable COD and InstaPay orders 13 of 13
  with idempotency replay, cleanup zero, on the contaminated
  duplicate-server port 3001; TypeScript exactly 1 baseline
  error; verify-project PASS. Production pending owner push,
  Hostinger redeploy, restart, and one test order.
- Detail and evidence:
  [tasks/2026-12-19-checkout-collation-fix/report.md](tasks/2026-12-19-checkout-collation-fix/report.md).

### 2026-12-19, Account theme and notifications
- Improved profile light mode, moved the bell into the account header and reduced the content gap. [Report and evidence](tasks/2026-12-19-profile-theme-header/report.md).

### 2026-12-19, Compact service order form
- Reduced form and introductory spacing on the quotation request page. [Report and evidence](tasks/2026-12-19-compact-quotation/report.md).

### 2026-12-19, Compact Managed IT request
- Reduced the footprint of all four steps and the adjacent service benefits. [Report and evidence](tasks/2026-12-19-compact-managed-it/report.md).

### 2026-12-19, Managed IT introduction and compact contact
- Matched the store hero treatment and reduced contact form spacing. [Report and evidence](tasks/2026-12-19-managed-hero-contact/report.md).
