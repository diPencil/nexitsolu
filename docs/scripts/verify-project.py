#!/usr/bin/env python3
"""Governance verification for this repository.

Run from the repository root:  python docs/scripts/verify-project.py

Checks (stdlib only):
  a) required governance files and directories exist
  b) internal Markdown links in AGENTS.md, README.md, docs/**/*.md resolve
     (external URLs, anchors, and .agents/ content are ignored)
  c) governance docs are English (no Arabic-script characters)
  d) docs/tooling/skills.lock.json parses; vendored skill paths exist and
     match the pinned HEAD when .git is present (warn-only otherwise)
  e) literal public asset references in app/, components/, and lib/
     exist under public/ (R2, A2-08)

Exit code is non-zero if any check FAILs. WARNs are reported, not hidden.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

REQUIRED_FILES = [
    "AGENTS.md",
    "README.md",
    "docs/constitution.md",
    "docs/project-guide.md",
    "docs/architecture/modules.md",
    "docs/DESIGN_SYSTEM.md",
    "docs/ERD.md",
    "docs/workflow.md",
    "docs/design/README.md",
    "docs/tooling/skills.md",
    "docs/tooling/skills.lock.json",
    "docs/scripts/verify-project.py",
    "docs/scripts/check-ui-controls.py",
    "docs/tasks/README.md",
]

REQUIRED_DIRS = [
    "docs/architecture",
    "docs/design",
    "docs/scripts",
    "docs/tasks",
    "docs/tooling",
]

ARABIC_RE = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]")
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")

failures = []
warnings = []


def report(ok, label, detail=""):
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {label}" + (f" -- {detail}" if detail else ""))
    if not ok:
        failures.append(label)


def warn(label, detail=""):
    print(f"[WARN] {label}" + (f" -- {detail}" if detail else ""))
    warnings.append(label)


def governance_markdown():
    files = [ROOT / "AGENTS.md", ROOT / "README.md"]
    files += sorted((ROOT / "docs").rglob("*.md"))
    return [f for f in files if f.is_file()]


def check_required():
    missing = [p for p in REQUIRED_FILES if not (ROOT / p).is_file()]
    report(not missing, "required governance files exist",
           "missing: " + ", ".join(missing) if missing else f"{len(REQUIRED_FILES)} files")
    missing_dirs = [p for p in REQUIRED_DIRS if not (ROOT / p).is_dir()]
    report(not missing_dirs, "required governance directories exist",
           "missing: " + ", ".join(missing_dirs) if missing_dirs else f"{len(REQUIRED_DIRS)} dirs")
    if not (ROOT / ".agents" / "skills").is_dir():
        warn(".agents/skills directory", "not vendored yet; see docs/tooling/skills.md")


def check_links():
    broken = []
    checked = 0
    for md in governance_markdown():
        text = md.read_text(encoding="utf-8", errors="replace")
        for target in LINK_RE.findall(text):
            if target.startswith(("http://", "https://", "mailto:", "#")):
                continue
            path_part = target.split("#", 1)[0]
            if not path_part:
                continue
            checked += 1
            resolved = (md.parent / path_part).resolve()
            if not resolved.exists():
                broken.append(f"{md.relative_to(ROOT)} -> {target}")
    report(not broken, "internal markdown links resolve",
           f"{checked} links checked" + ("; broken: " + "; ".join(broken) if broken else ""))


def check_english():
    offenders = []
    for md in governance_markdown():
        text = md.read_text(encoding="utf-8", errors="replace")
        if ARABIC_RE.search(text):
            offenders.append(str(md.relative_to(ROOT)))
    report(not offenders, "governance docs are English (no Arabic script)",
           "offenders: " + ", ".join(offenders) if offenders else "clean")


def check_skills_lock():
    lock_path = ROOT / "docs" / "tooling" / "skills.lock.json"
    try:
        lock = json.loads(lock_path.read_text(encoding="utf-8"))
        skills = lock["skills"]
    except Exception as exc:  # noqa: BLE001 - report any parse failure
        report(False, "skills.lock.json parses", str(exc))
        return
    report(True, "skills.lock.json parses", f"{len(skills)} skills pinned")
    for skill in skills:
        target = ROOT / skill["path"]
        if skill.get("status") != "vendored":
            warn(f"skill {skill['name']} vendoring",
                 f"status={skill.get('status')}; pinned {skill['commit'][:12]}; see docs/tooling/skills.md")
            continue
        if not target.is_dir():
            report(False, f"skill {skill['name']} path exists", skill["path"])
            continue
        git_dir = target / ".git"
        if not git_dir.exists():
            warn(f"skill {skill['name']} HEAD check", "no .git in vendored copy")
            continue
        try:
            head = subprocess.run(
                ["git", "-C", str(target), "rev-parse", "HEAD"],
                capture_output=True, text=True, timeout=30,
            ).stdout.strip()
        except Exception as exc:  # noqa: BLE001
            warn(f"skill {skill['name']} HEAD check", f"git unavailable: {exc}")
            continue
        report(head == skill["commit"], f"skill {skill['name']} HEAD matches lock",
               f"head={head[:12]} lock={skill['commit'][:12]}")


ASSET_RE = re.compile(
    r'["\'`](/[A-Za-z0-9_./%()&-]+\.(?:png|jpg|jpeg|webp|svg|mp4|json))["\'`]'
)


def check_public_assets():
    referenced = set()
    for folder in ("app", "components", "lib"):
        base = ROOT / folder
        if not base.is_dir():
            continue
        for path in base.rglob("*"):
            if path.suffix not in (".ts", ".tsx"):
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            referenced.update(ASSET_RE.findall(text))
    missing = sorted(
        ref for ref in referenced
        if not (ROOT / "public" / ref.lstrip("/")).is_file()
    )
    report(not missing, "referenced public assets exist",
           f"{len(referenced)} references checked"
           + ("; missing: " + ", ".join(missing) if missing else ""))


def main():
    print(f"verify-project: root={ROOT}")
    check_required()
    check_links()
    check_english()
    check_skills_lock()
    check_public_assets()
    print(f"RESULT: {'FAIL' if failures else 'PASS'} "
          f"({len(failures)} failures, {len(warnings)} warnings)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
