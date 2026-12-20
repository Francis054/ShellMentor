"""The Guide's knowledge files (content/guide/*.yaml), loaded once per file
change, plus small text helpers shared by the coach and the tutor."""
from __future__ import annotations

import difflib
import re
from functools import lru_cache
from pathlib import Path

import yaml
from django.conf import settings


def _path(name: str) -> Path:
    return Path(settings.CONTENT_DIR) / "guide" / name


@lru_cache(maxsize=8)
def _read(path: str, mtime: float, key: str) -> tuple:
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8")) or {}
    return tuple(data.get(key) or [])


def _load(name: str, key: str) -> tuple:
    p = _path(name)
    if not p.exists():
        return ()
    return _read(str(p), p.stat().st_mtime, key)


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").replace("-", " ").replace("_", " ")).strip().casefold()


# ---------------------------------------------------------------- tools
def tools() -> tuple:
    return _load("tools.yaml", "tools")


def tool_index() -> dict[str, dict]:
    idx: dict[str, dict] = {}
    for t in tools():
        for n in [t.get("name", ""), *(t.get("aliases") or [])]:
            if n:
                idx.setdefault(str(n).casefold(), t)
    return idx


def find_tool(name: str) -> dict | None:
    return tool_index().get((name or "").casefold())


def close_tools(name: str, n: int = 2) -> list[str]:
    return difflib.get_close_matches((name or "").casefold(), list(tool_index()), n=n, cutoff=0.6)


# ---------------------------------------------------------------- glossary
def terms() -> tuple:
    return _load("glossary.yaml", "terms")


def _stem(word: str) -> str:
    for suf in ("ing", "ies", "es", "ed", "s"):
        if len(word) > 4 and word.endswith(suf) and not word.endswith("ss"):
            return word[: -len(suf)] + ("y" if suf == "ies" else "")
    return word


def stem_text(text: str) -> str:
    """Lower case, punctuation to spaces, and word endings dropped, so
    "password spray" finds "Password spraying" and "attacks" finds "attack"."""
    t = norm(re.sub(r"[^\w\s/&-]", " ", text or ""))
    return " ".join(_stem(w) for w in t.split())


def term_index() -> dict[str, dict]:
    idx: dict[str, dict] = {}
    for t in terms():
        for n in [t.get("term", ""), *(t.get("aliases") or [])]:
            if n:
                idx.setdefault(stem_text(str(n)), t)
    return idx


def terms_in(text: str, limit: int = 3) -> list[dict]:
    """Glossary terms mentioned in `text`, longest names first, each once."""
    t = " " + stem_text(text) + " "
    found: list[dict] = []
    idx = term_index()
    for name in sorted(idx, key=len, reverse=True):
        if len(name) < 3:
            continue
        if f" {name} " in t:
            term = idx[name]
            if term not in found:
                found.append(term)
                t = t.replace(f" {name} ", "  ")  # a shorter alias inside a longer term does not count again
        if len(found) >= limit:
            break
    return found


# ---------------------------------------------------------------- errors
@lru_cache(maxsize=4)
def _compiled(key: tuple) -> tuple:
    out = []
    for e in key:
        try:
            out.append((re.compile(e[0], re.I), e[1]))
        except re.error:
            continue
    return tuple(out)


def errors() -> tuple:
    raw = _load("errors.yaml", "errors")
    return _compiled(tuple((e.get("match", ""), id(e)) for e in raw)), {id(e): e for e in raw}


def match_error(lines: list[str]) -> tuple[dict, str] | None:
    """The first error rule (file order) that matches any line, with that line."""
    compiled, by_id = errors()
    for rx, eid in compiled:
        for ln in lines:
            if rx.search(ln):
                return by_id[eid], ln.strip()
    return None
