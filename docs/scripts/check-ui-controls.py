#!/usr/bin/env python3
"""UI controls contract scan.

Run from the repository root:  python docs/scripts/check-ui-controls.py
Optional:  --strict  exit non-zero when violations are found.

Contract (docs/DESIGN_SYSTEM.md): no raw HTML <input>, <select>, or
<textarea> outside components/ui. Existing violations are legacy debt and
are reported as warnings; new violations block delivery.
"""

import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_RE = re.compile(r"<(input|select|textarea)(?=[\s/>])")
SCAN_DIRS = ["app", "components"]
EXCLUDE_PREFIX = Path("components") / "ui"


def main():
    strict = "--strict" in sys.argv[1:]
    per_file = {}
    totals = Counter()
    for scan in SCAN_DIRS:
        base = ROOT / scan
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*.tsx")):
            rel = path.relative_to(ROOT)
            if EXCLUDE_PREFIX in rel.parents or rel.parent == EXCLUDE_PREFIX:
                continue
            if str(rel).startswith(str(EXCLUDE_PREFIX)):
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            hits = Counter(RAW_RE.findall(text))
            if hits:
                per_file[str(rel)] = hits
                totals.update(hits)
    total = sum(totals.values())
    print("check-ui-controls: raw <input>/<select>/<textarea> outside components/ui")
    for rel in sorted(per_file):
        detail = ", ".join(f"{tag}={count}" for tag, count in sorted(per_file[rel].items()))
        print(f"[WARN] {rel}: {detail}")
    print(f"TOTAL: {total} raw controls in {len(per_file)} files "
          f"({', '.join(f'{tag}={count}' for tag, count in sorted(totals.items())) or 'none'})")
    if total:
        print("These are legacy-debt warnings unless introduced by the current task; "
              "see docs/DESIGN_SYSTEM.md form controls contract.")
    if strict and total:
        print("RESULT: FAIL (strict mode)")
        return 1
    print("RESULT: PASS (warnings reported above)" if total else "RESULT: PASS (clean)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
