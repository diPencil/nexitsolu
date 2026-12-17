# Task Records and Evidence

Every non-trivial task gets a folder here. "Done" without evidence is not
accepted ([AGENTS.md](../../AGENTS.md), [workflow.md](../workflow.md)).

## Layout per task

```text
docs/tasks/<task-name>/
  plan.md       Goal, scope, acceptance criteria, steps, risks
  report.md     What was done, files changed, commands run, results,
                what was not verified, remaining blockers
  evidence/     Real logs, screenshots, JSON outputs proving the result
```

Use a dated, descriptive name, for example
`2026-12-17-governance-foundation/`.

## Rules

- `plan.md` is written before implementation (workflow phase 1).
- Evidence is real output from commands actually run and screenshots
  actually taken. Never fabricate, trim failures out, or present staged or
  emulated checks as live verification.
- The delivery is also recorded in [../workflow.md](../workflow.md).
- Secrets never enter task records or evidence.
