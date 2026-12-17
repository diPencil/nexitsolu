# Plan — Governance Foundation (2026-12-17)

## Goal

Establish constitution/evidence-driven governance for this brownfield
project without changing application code: entry-point agent contract,
linked governance documents, verification scripts, task/evidence system,
risk register with the real open risks, and pinned external agent skills.

## Scope

In scope (additions only): `AGENTS.md`, `README.md`, `docs/**`,
`.agents/skills/**` (vendoring pending owner approval, see report).

Out of scope: application code changes, deletions, commits, pushes,
builds, database work, fixing the recorded risks (separate tasks).

## Acceptance criteria

1. Seven governance documents exist and cross-link without broken internal
   links; all documentation in English.
2. Risk register records the critical/high risks from the 2026-12-17 audit
   honestly; governance does not claim the system is clean.
3. Five external skill repositories cloned, pinned by commit in
   `docs/tooling/skills.lock.json`, capabilities documented from their real
   contents, usage rules binding (reference only, never override
   governance, never execute bundled code without owner approval).
4. `python docs/scripts/verify-project.py` passes (warnings reported).
5. `python docs/scripts/check-ui-controls.py` runs and reports the real
   legacy raw-control count.
6. Pre-existing uncommitted folder reorganization preserved exactly; no
   application files changed by this task.
7. Delivery recorded in `docs/workflow.md`; evidence log is real output.

## Steps

1. Read audit, memory topic, staged source (globals.css, Prisma schema).
2. Clone the five skill repositories shallow; record SHA/branch/size/
   license; read their READMEs; scan for executable surfaces.
3. Author governance documents locally; generate ERD from the real schema.
4. Self-verify against a merged staged view; transfer to the project;
   verify on the project machine; capture evidence.
