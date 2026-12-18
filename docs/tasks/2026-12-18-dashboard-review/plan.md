# Plan: Full Dashboard Logic Review (2026-12-18)

Owner request (Egyptian Arabic, 2026-12-18): review the logic of the whole dashboard, all pages and tabs, frontend, backend, and database; produce a problems report, then a solutions report; do not break anything. Owner granted full permission to work and experiment on the project machine, with the binding condition that nothing is broken.

## Scope
- Admin frontend: all 22 files under `app/admin/**` (21 routes plus layout, including products/new), admin-used shared components, i18n keys used by admin.
- Admin backend: all 32 route files under `app/api/admin/**` (74 methods), middleware, auth, mail, notifications, activity, subscriptions helpers, invoice and quotation PDF generation.
- Database: all 26 Prisma models, relations, delete behavior, status vocabulary, money fields, and cross-layer consistency between schema, API, and frontend.

## Method
1. Fresh text copy fetched from the owner machine on 2026-12-18 (excluding env files, images, node_modules, build output, generated code, database files, vendored skills), so the review matches current code including the 2026-12-17 security hardening and uncommitted hero and em dash work.
2. Three parallel read-only audits: frontend, backend/API, database/cross-layer. Findings carry file:line evidence and are marked VERIFIED (provable from code) or SUSPECTED (needs runtime or live-data confirmation).
3. Coordinator cross-check: duplicate root causes across layers are grouped in the problems report; IDs stay traceable to the layer audit (A frontend, B backend, C database).
4. Runtime probing limited to GET page loads on the already running dev server. No mutations.

## Hard limits honored
- No code, config, or schema changes. No database writes, migrations, db push, or build (the build script runs prisma db push with accept-data-loss and was never run).
- No POST, PUT, PATCH, or DELETE against real data. No env values or secrets read or printed. No commit, no push.
- Only writes: this task folder (plan, two reports) and owner delivery copies.

## Deliverables
- `01-problems-report.md`: coverage inventory, findings by area with severity, evidence, impact, and when each problem will be faced.
- `02-solutions-report.md`: fix approach per finding ID, phasing, effort, risk, verification, and what not to touch. No fixes implemented in this task.

Related: [Constitution](../../constitution.md), [Module boundaries](../../architecture/modules.md), [ERD](../../ERD.md), [Workflow and risk register](../../workflow.md).
