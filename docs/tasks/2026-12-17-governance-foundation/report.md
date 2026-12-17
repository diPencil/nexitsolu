# Report — Governance Foundation (2026-12-17)

## Delivered

- `AGENTS.md` (entry point with read-first chain), `README.md`.
- `docs/constitution.md`, `docs/project-guide.md`,
  `docs/architecture/modules.md`, `docs/DESIGN_SYSTEM.md`, `docs/ERD.md`
  (generated from the real Prisma schema, 26 models), `docs/workflow.md`
  (6-phase lifecycle, 21-item risk register, delivery record),
  `docs/design/README.md`, `docs/tooling/skills.md`,
  `docs/tooling/skills.lock.json`, `docs/scripts/verify-project.py`,
  `docs/scripts/check-ui-controls.py`, `docs/tasks/README.md`, and this
  task folder with plan, report, and evidence.
- Cross-linking is explicit: AGENTS.md directs every agent to the
  constitution, module boundaries, design contract, and workflow recording
  before starting. The constitution states the database gate (migration +
  ERD update in the same task) and the UI gate (no raw
  input/select/textarea outside `components/ui`, enforced by
  `check-ui-controls.py`). Evidence rule: plan + report + evidence per
  non-trivial task; "done" without evidence is not accepted.

## External skills

Five repositories cloned shallow on 2026-12-17 and pinned in
`docs/tooling/skills.lock.json` (21st-ai, agent-skills, rea,
ui-ux-pro-max, security-audit). Capabilities documented from their real
READMEs in `docs/tooling/skills.md`.

**Blocked:** vendoring into `.agents/skills/` inside this repository.
The cloned content initially failed an automated execution-risk check in
the agent environment, so vendoring was held for explicit owner approval
(`rea` alone is 208 MB / 10,910 files). The owner approved vendoring all
five on 2026-12-17; they were cloned into `.agents/skills/` on the project
machine the same day and every HEAD was verified against its pinned commit
(21st-ai 12 files, agent-skills 290, rea 10,905, ui-ux-pro-max 798,
security-audit 637). No bundled skill code was executed; skills remain
references only and never override governance.

## Verification

Run on the project machine (Windows, Python 3.12.10) on 2026-12-17; real
output in `evidence/verify-output.txt`:

- `python docs/scripts/verify-project.py` — **PASS** (0 failures,
  6 warnings): 14 required files, 5 directories, 84 internal links
  resolve, docs English-clean, skills lock parses with 5 pins. The
  6 warnings are the pending skills vendoring (above).
- `python docs/scripts/check-ui-controls.py` — **PASS with legacy
  warnings**: 181 raw controls in 34 files (input=132, select=31,
  textarea=18) outside `components/ui`. Recorded as debt; new violations
  block delivery.
- Git after: 255 pre-existing refactor entries unchanged (96 renames +
  159 modified) plus untracked `AGENTS.md`, `README.md`, `docs/`. No
  application file was changed by this task. No commit.

## Not done / not verified

- No skill code executed; vendoring copies files only, execution still needs per-command owner approval.
- No application code changed; pre-existing folder reorganization
  preserved. No commit or push. No build, database, or dev-server run.
- Recorded risks R-01 to R-21 remain open; this task documents them, it
  does not fix them.
