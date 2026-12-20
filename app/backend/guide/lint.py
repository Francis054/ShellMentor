"""Checks the Guide's content files. No Django needed, so it runs anywhere:

    python3 backend/guide/lint.py content            # all missions + guide files
    python3 backend/guide/lint.py content <slug>...  # some missions only

The loader runs the same checks, so a bad file never reaches learners.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml


class ContentError(ValueError):
    pass


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", str(s)).strip().casefold()


def _leaks(text: str, answer: str) -> bool:
    """True when `answer` appears in `text` as a whole token (not inside a longer word or number)."""
    a = _norm(answer)
    if len(a) < 3:  # "7", "no" etc. would match everywhere; the authoring rule still applies
        return False
    t = _norm(text)
    return re.search(r"(?<![\w.])" + re.escape(a) + r"(?![\w])", t) is not None


def objective_errors(objectives: list[dict]) -> list[str]:
    errs: list[str] = []
    for i, o in enumerate(objectives):
        key = o.get("key", f"#{i + 1}")
        steps = o.get("steps")
        if steps is not None:
            if not isinstance(steps, list) or not steps:
                errs.append(f"{key}: steps must be a non-empty list")
                steps = []
            for j, st in enumerate(steps, 1):
                if not isinstance(st, dict) or not str(st.get("say", "")).strip():
                    errs.append(f"{key}: step {j} needs a 'say'")
                extra = set(st) - {"say", "run"} if isinstance(st, dict) else set()
                if extra:
                    errs.append(f"{key}: step {j} has unknown fields {sorted(extra)}")
        for f in ("teach", "look_for"):
            if f in o and not isinstance(o[f], str):
                errs.append(f"{key}: {f} must be text")
        texts = [str(o.get("teach", "")), str(o.get("look_for", ""))]
        texts += [f"{st.get('say', '')}\n{st.get('run', '')}" for st in (steps or []) if isinstance(st, dict)]
        blob = "\n".join(texts)
        # this objective's answers and every later one's must not appear
        for later in objectives[i:]:
            for ans in later.get("answers") or []:
                if _leaks(blob, ans):
                    errs.append(f"{key}: teaching text gives away the answer of {later.get('key')} ({ans!r})")
    return errs


def check_mission(path: Path) -> list[str]:
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    return [f"{data.get('slug', path.parent.name)}: {e}" for e in objective_errors(data.get("objectives") or [])]


def check_kb(root: Path) -> list[str]:
    errs: list[str] = []
    g = root / "guide"
    tools = (yaml.safe_load((g / "tools.yaml").read_text()) or {}).get("tools", []) if (g / "tools.yaml").exists() else []
    for t in tools:
        if not t.get("name") or not t.get("what"):
            errs.append(f"tools.yaml: {t.get('name', '?')} needs name and what")
        if not isinstance(t.get("flags", {}), dict):
            errs.append(f"tools.yaml: {t.get('name')}: flags must be a mapping")
    terms = (yaml.safe_load((g / "glossary.yaml").read_text()) or {}).get("terms", []) if (g / "glossary.yaml").exists() else []
    for t in terms:
        if not t.get("term") or not t.get("short"):
            errs.append(f"glossary.yaml: {t.get('term', '?')} needs term and short")
    errors = (yaml.safe_load((g / "errors.yaml").read_text()) or {}).get("errors", []) if (g / "errors.yaml").exists() else []
    for e in errors:
        try:
            re.compile(e.get("match", ""))
        except re.error as exc:
            errs.append(f"errors.yaml: bad match {e.get('match')!r}: {exc}")
        if not e.get("why") or not e.get("fix"):
            errs.append(f"errors.yaml: {e.get('match')!r} needs why and fix")
    # every name must be unique so lookups are unambiguous
    for label, items, field in (("tools.yaml", tools, "name"), ("glossary.yaml", terms, "term")):
        seen: set[str] = set()
        for it in items:
            n = _norm(it.get(field, ""))
            if n in seen:
                errs.append(f"{label}: duplicate {n!r}")
            seen.add(n)
    return errs


def main(argv: list[str]) -> int:
    root = Path(argv[1] if len(argv) > 1 else "content")
    only = set(argv[2:])
    errs = check_kb(root)
    n = 0
    for path in sorted(root.glob("missions/*/*/mission.yaml")):
        if only and path.parent.name not in only:
            continue
        n += 1
        errs += check_mission(path)
    for e in errs:
        print("ERROR", e)
    print(f"{n} missions checked, {len(errs)} problems")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
