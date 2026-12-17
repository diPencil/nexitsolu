# Constitution — Engineering Laws

This constitution governs all work in this repository. It is binding on AI
agents, human developers, and automated tools. Entry point:
[AGENTS.md](../AGENTS.md). Task lifecycle and risks:
[workflow.md](workflow.md). Module ownership:
[architecture/modules.md](architecture/modules.md).

## 1. Layer responsibilities

| Layer | Location | Owns | Must not |
| --- | --- | --- | --- |
| Pages / routes | `app/` (excluding `app/api`) | Routing, page composition, page-level state | Business rules, direct DB access, raw form controls |
| API routes | `app/api/` | HTTP boundary: auth check, input validation, calling domain logic, response shaping | Trusting client-sent prices/roles; leaking internal errors or password hashes |
| Reusable components | `components/` (layout, sections, cart, chat, providers, feedback, profile) | Shared UI composition | Fetching admin data without a session; hardcoding business figures |
| Design primitives | `components/ui/` | shadcn/ui primitives by category (actions, forms, overlays, navigation, data-display, feedback, layout, hooks) | Business logic, API calls |
| Domain / infrastructure lib | `lib/` by domain (auth, db, i18n, cart, activity, messaging, subscriptions, ai, shared) | Auth config, Prisma client, mail, realtime, notifications, i18n/cart contexts | UI rendering except context providers |
| Data model | `prisma/schema.prisma` | Single schema source; mirrored in [ERD.md](ERD.md) | Ad-hoc schema drift |
| Governance | `AGENTS.md`, `docs/` | Laws, contracts, evidence, risk register | Application code |

## 2. Folder contracts (current layout, established 2026-12-17)

- `lib/{activity,ai,auth,cart,db,i18n,messaging,shared,subscriptions}` —
  no loose files in the `lib/` root; every file belongs to a domain folder.
- `components/{cart,chat,feedback,layout,profile,providers,sections,types}`
  plus `components/ui/{actions,data-display,feedback,forms,hooks,layout,
  navigation,overlays}` — no loose files in the `components/` or
  `components/ui/` roots.
- New files go into the owning domain/category folder. A new category needs
  a recorded reason in the task report and an update to
  [architecture/modules.md](architecture/modules.md).

## 3. Security laws

1. **Server-side authorization.** Identity, ownership, and role checks run on
   the server for every API route. Middleware and client redirects are not
   authorization. Authenticated-but-forbidden returns 403; unauthenticated
   returns 401.
2. **Input validation.** Every external input is validated server-side
   (type, range, format, length). Hand-rolled presence checks alone are
   legacy debt; new routes use a schema validator.
3. **Parameterized data access.** All queries go through Prisma's typed
   client. Raw SQL, if ever unavoidable, must be parameterized and reviewed.
4. **Secrets.** Secrets live only in environment variables. Never in code,
   chat, logs, URLs, or documentation. No hardcoded fallback passwords or
   connection strings. API keys never travel in URL query strings.
5. **No data leakage.** API responses never include password hashes,
   internal cost fields, stack traces, or other users' data. Public
   endpoints return the minimum fields.
6. **Rate limiting** on authentication, public forms, and AI endpoints is
   required before public production exposure (currently missing — see the
   [risk register](workflow.md)).
7. **Realtime channels** carrying user data must be private/presence
   channels with server authorization, never guessable public channels.
8. **TLS verification stays on** for SMTP and every outbound connection.

## 4. Data integrity laws

1. **Database gate: no database change without a migration plus updating
   [ERD.md](ERD.md) in the same task.** Schema changes are reviewed,
   backward-compatible where possible, and reversible or explicitly
   approved as destructive by the owner.
2. The current build-time `prisma db push --accept-data-loss` practice is a
   **critical recorded risk**, not an approved workflow. Replacing it with
   versioned migrations is a priority task. Nobody runs it against a real
   database.
3. Multi-write business operations (orders, stock, purchases, refunds) run
   in transactions. Partial completion must not corrupt money or stock.
4. Money-moving and order-creating operations must be idempotent or
   duplicate-safe (unique constraints, idempotency keys, race-safe number
   generation — never `count() + offset`).
5. Money is stored as `Float` today: legacy debt. Target is `Decimal` with
   an explicit currency. New money fields must not deepen the debt without
   an owner-approved reason recorded in the task report.
6. Server re-computes prices, shipping, and totals from the database.
   Client-sent money figures are display data, never truth.

## 5. Code quality laws

- Strict TypeScript; no new lazy `any`, `@ts-ignore`, or `eslint-disable`.
  `typescript.ignoreBuildErrors` in `next.config.mjs` is legacy debt: the
  type check is still run and compared to the recorded baseline in
  [workflow.md](workflow.md), and no new errors may be introduced.
- Explicit loading, empty, and error states in UI; consistent API error
  shapes without internal details.
- No fabricated content: listing/site content comes from real data or real
  project sources. No decorative dead buttons, fake statistics, or
  unsupported capability claims in product UI.
- UI controls follow the [design system](DESIGN_SYSTEM.md) contract: no raw
  HTML `input`/`select`/`textarea` outside `components/ui`, enforced by
  `docs/scripts/check-ui-controls.py`.

## 6. Change laws

- Brownfield protection: never delete or rewrite working code without
  explicit owner approval ([AGENTS.md](../AGENTS.md)).
- Every non-trivial task follows the 6-phase lifecycle and leaves evidence
  in [docs/tasks/](tasks/README.md) plus a delivery record in
  [workflow.md](workflow.md). "Done" without evidence is not accepted.
- Governance documents are updated in the same task that changes the facts
  they describe (schema, modules, design tokens, risks, skills).
