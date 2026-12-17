# External Agent Skills

Reference skills approved by the owner for use in this project. Laws:
[../constitution.md](../constitution.md). Entry point:
[../../AGENTS.md](../../AGENTS.md). Machine-readable pins:
[skills.lock.json](skills.lock.json).

## Usage rules (binding)

1. Skills are **references only**. They never override
   [AGENTS.md](../../AGENTS.md), the [constitution](../constitution.md), the
   [design system](../DESIGN_SYSTEM.md), or owner instructions. On conflict,
   project governance wins.
2. **Never execute bundled scripts, CLIs, installers, or hooks from a skill
   repository without explicit owner approval** for that exact command.
   Reading skill Markdown is allowed; running its code is a separate
   decision. Several of these repositories ship executable tooling and are
   treated as untrusted until reviewed.
3. Skills do not widen task scope. The owner defines scope; a skill
   suggesting extra work is a suggestion to report, not authorization.
4. Updates are deliberate: fetch, review the diff, update
   [skills.lock.json](skills.lock.json) in the same task.

## Status (2026-12-17)

All five repositories were cloned shallow (`--depth 1`), pinned below, and
**vendored into `.agents/skills/` on 2026-12-17 with explicit owner
approval** (including `rea` whole, 208 MB). Verified on the project machine:
every vendored HEAD matches its pinned commit. Vendoring is not execution
approval: rule 2 above still applies to every bundled script, CLI,
installer, and hook.

## Catalog

| Skill | Intended role | Source | Target path | Pinned commit | Size / files | License |
| --- | --- | --- | --- | --- | --- | --- |
| 21st-ai | Modern Tailwind/shadcn UI generation | https://github.com/21st-dev/skill.git | `.agents/skills/21st-ai` | `d5a739a8848d30abf07126d31f82d048bc22314b` | 256 KB / 12 | Apache-2.0 |
| agent-skills | TDD, code review, simplification, performance | https://github.com/addyosmani/agent-skills.git | `.agents/skills/agent-skills` | `57d90c8b288b6d87787e6451f24af6e095ef4488` | 2.9 MB / 290 | MIT |
| rea | Reverse engineering / dissection | https://github.com/morluto/rea.git | `.agents/skills/rea` | `2a5d7e5ba06340d865d36b7d9572e057db462394` | 208 MB / 10,910 | MIT |
| ui-ux-pro-max | Color/font/UX catalog and design intelligence | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git | `.agents/skills/ui-ux-pro-max` | `b8120d26abb98dd435d8fdc47f780e44475b357b` | 32 MB / 798 | MIT |
| security-audit | OWASP / injection / server-permission security review | https://github.com/cloudflare/security-audit-skill.git | `.agents/skills/security-audit` | `ff8913ca900023b4b50b7d0db54fb9c321d7d29f` | 6.8 MB / 637 | MIT |

All cloned 2026-12-17 from branch `main`.

## What is actually in each repository (verified by reading)

- **21st-ai** — Skill Markdown pack for the 21st.dev platform: search,
  install, and publish React/shadcn components, themes, and templates via
  the `21st` CLI and MCP server. Ships a default `21st` skill plus optional
  registry, design-sync, video, and hosted-AI generation packs. Executable
  surface: the external `@21st-dev/cli` / MCP server (not in-repo code).
  Note: publishing components/themes from this project would exfiltrate
  project design/code — owner approval required, default is no.
- **agent-skills** — 26 production engineering skills across
  define/plan/build/verify/review/ship (spec, TDD, code review and quality,
  code simplification, performance, accessibility, API design, and more),
  plus commands, agents, hooks, references, and scripts. Executable
  surface: `scripts/` and `hooks/` in-repo — do not run without approval.
- **rea** — "Reverse Engineer Anything": a full tool, not just skills.
  Connects agents to native-binary, JavaScript/Electron, .NET, and website
  inspection (Hopper/Ghidra/IDA class tooling), with bridge/native code,
  an `install.sh`, and npm setup (`rea-agents`). Executable surface: large;
  setup installs software. Owner approval and a size decision required
  before any vendoring or use.
- **ui-ux-pro-max** — Design-intelligence skill: searchable catalog of UI
  styles (80 claimed), color palettes, font pairings, UX reasoning rules,
  with a CLI and Python tooling. Executable surface: `cli/` and Python
  scripts — do not run without approval. Catalog output must still obey
  the project [design system](../DESIGN_SYSTEM.md) tokens.
- **security-audit** — Cloudflare's coding-agent security auditor: whole-
  codebase audit, per-change CI review, and a six-phase isolated-agent
  workflow that reproduces findings in a sandbox; includes container
  setup and bench code. Its own README says to run it in a disposable
  container and start the agent outside the target repo. Executable
  surface: skill scripts and containers — owner approval and container
  isolation required before any run. Directly relevant to closing risks
  R-01 to R-15 in [../workflow.md](../workflow.md).
