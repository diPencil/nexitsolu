# AGENTS.md, Entry Point for Every Agent and Developer

This file is the mandatory entry point for any AI agent, human developer, or
automated tool working in this repository (NexIT Solutions / Nexitweb).
**Before starting any task, read this file, then follow the chain below.**
Work that skips this chain is not accepted.

## Read-first chain (in order)

1. [Constitution](docs/constitution.md), engineering laws, layer
   responsibilities, security and data-integrity rules, and the database gate.
2. [Module boundaries](docs/architecture/modules.md), who owns what, and the
   import rules between modules.
3. [Design system](docs/DESIGN_SYSTEM.md), design tokens and the form
   controls contract for every UI change.
4. [Workflow](docs/workflow.md), the 6-phase task lifecycle, the risk
   register, and the delivery record where finished work is recorded.
5. [Project guide](docs/project-guide.md), stack, how to run, deployment
   notes, and environment variable names.
6. [ERD](docs/ERD.md), the single source of truth for the data model.
7. [Agent skills](docs/tooling/skills.md), external reference skills and
   their usage rules. Skills are references only; they never override this
   file or the constitution.

## Authority and scope

- The project owner defines the scope of every task. Agents and developers
  execute exactly inside that scope: no invented features, no unsolicited
  redesigns, no silent scope expansion.
- This is a **brownfield** project with working production-shaped code.
  Never delete, wipe, or rewrite working code without explicit owner approval.
- Significant pricing, financial, permission, supplier-contract, migration, or
  architecture decisions are reported to the owner before implementation.

## Language policy

- Technical documentation, work plans, code comments, commit messages, and
  delivery records are written in **English**.
- Conversation with the owner is in Egyptian Arabic, or the language the
  owner requests.
- No em dash character in product UI text, documentation, or code comments. Use a comma, colon, or parentheses instead.
- Product UI text is bilingual English/Arabic with full RTL/LTR support; see
  the [design system](docs/DESIGN_SYSTEM.md).

## Zero hallucination, evidence-driven development

- Never invent test results, financial figures, API responses, or success
  claims. A claim of "done" or "verified" requires real evidence: a command
  that was actually run and its real output, a screenshot actually taken, or
  a response actually received.
- Distinguish clearly between inspected, staged, and executed evidence.
  File inspection, a successful build, or an emulated check alone never
  proves a live behavior.
- If blocked, state the blocker plainly and stop that part. Do not fabricate
  a workaround result.
- Every non-trivial task gets a folder under
  [docs/tasks/](docs/tasks/README.md) with `plan.md`, `report.md`, and an
  `evidence/` folder containing real logs or screenshots. **"Done" without
  evidence is not accepted.** Record the delivery in
  [docs/workflow.md](docs/workflow.md).

## Code quality law

- Strict TypeScript. New code must not use lazy `any`, `@ts-ignore`, or
  `eslint-disable` to silence the compiler. Existing violations are legacy
  debt recorded in the [risk register](docs/workflow.md); fix them only
  inside an approved task, never by mass-refactor without a task.
- Handle loading, empty, and error states explicitly in UI and API code.
- Validate all external input on the server. Identity, ownership, and role
  checks always happen server-side; client-side guards are UX only.
- No secrets in chat, code, logs, or documentation. Secrets live in
  environment variables only. See the
  [constitution](docs/constitution.md) security laws.

## UI controls contract

- **No raw HTML `input`, `select`, or `textarea` outside `components/ui`.**
  Every form control comes from the design system components so styling,
  focus states, and RTL behavior stay consistent.
- `docs/scripts/check-ui-controls.py` is the enforcement scan. Legacy
  violations are reported honestly as warnings and tracked as debt; new
  violations are not accepted.
- No default browser dropdowns or unstyled native controls in product UI.

## Database gate

- **No database change without a migration plus updating
  [docs/ERD.md](docs/ERD.md) in the same task.** Since Phase 3 the
  build script no longer runs `prisma db push --accept-data-loss`
  or touches the database at all. Migrations remain owner-gated;
  never run db push against a real database.

## Verification before delivery

- Run `python docs/scripts/verify-project.py` from the repository root; all
  checks must pass (warnings must be reported, not hidden).
- Run the type check and compare against the recorded baseline; no new
  errors may be introduced. See [docs/workflow.md](docs/workflow.md).
- Never claim a check passed if it was not executed.
