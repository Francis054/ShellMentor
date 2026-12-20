"""The built-in Guide as the lesson tutor: answers from the glossary, the tool
notes and the lessons themselves (the best-matching lesson section, ranked by
shared rare words). Hint mode adds a question to think about instead of more text."""
from __future__ import annotations

import math
import re
from collections import Counter

from common.modules import MODULES
from learning.models import Lesson

from . import kb
from .coach import tool_card

STOP = set("""a an and are as at be been but by can could did do does doing for from had has have how i if in into is it
its just me my no not of on or our so than that the their them then there these they this to too us was we were what
when where which who why will with would you your yours about explain tell please show give want know mean means
meaning define definition difference between vs versus does do""".split())


def tokens(text: str) -> list[str]:
    out = []
    for w in re.findall(r"[a-z0-9]+", (text or "").casefold()):
        if w in STOP or len(w) < 2:
            continue
        for suf in ("ing", "ies", "es", "ed", "s"):
            if len(w) > 4 and w.endswith(suf):
                w = w[: -len(suf)] + ("y" if suf == "ies" else "")
                break
        out.append(w)
    return out


def chunks() -> list[dict]:
    """Every lesson split at its '## ' headings into sections."""
    out = []
    for les in Lesson.objects.select_related("track").order_by("track__order", "order"):
        section, buf = les.title, []
        for line in (les.body_md or "").splitlines() + ["## "]:
            if line.startswith("## "):
                text = "\n".join(buf).strip()
                if text:
                    out.append({"lesson": les, "module": les.track.module, "section": section, "text": text,
                                "tokens": Counter(tokens(f"{section} {section} {text}"))})
                section, buf = line[3:].strip(), []
            else:
                buf.append(line)
    return out


def search(question: str, module: str | None = None, lesson=None) -> tuple[dict | None, float]:
    q = set(tokens(question))
    if not q:
        return None, 0.0
    all_chunks = chunks()
    df = Counter(t for c in all_chunks for t in set(c["tokens"]))
    n = len(all_chunks) or 1
    best, best_score = None, 0.0
    for c in all_chunks:
        score = sum(math.log(1 + n / df[t]) * (1 + math.log(c["tokens"][t])) for t in q if c["tokens"][t])
        if lesson is not None and c["lesson"].id == lesson.id:
            score *= 1.5
        elif module and c["module"] == module:
            score *= 1.2
        if score > best_score:
            best, best_score = c, score
    return best, best_score


def _excerpt(text: str, question: str, limit: int = 900) -> str:
    """The paragraphs of a section that share the most words with the question, up to `limit` characters."""
    q = set(tokens(question))
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    ranked = sorted(range(len(paras)), key=lambda i: -len(q & set(tokens(paras[i]))))
    keep, size = [], 0
    for i in ranked:
        if size + len(paras[i]) > limit and keep:
            break
        keep.append(i)
        size += len(paras[i])
    return "\n\n".join(paras[i] for i in sorted(keep))


def _think(lesson, question: str) -> str:
    objectives = list(lesson.objectives or []) if lesson is not None else []
    if not objectives:
        return "\n\n**Think about it:** how would you explain this to a friend in one sentence?"
    q = set(tokens(question))
    best = max(objectives, key=lambda o: len(q & set(tokens(o))))
    return f"\n\n**Check yourself:** can you {best[0].lower() + best[1:]}?"


def reply(module: str, level: str, lesson, mode: str, question: str) -> str:
    q = (question or "").strip()
    parts: list[str] = []
    found_term = kb.terms_in(q, limit=1)
    if found_term:
        t = found_term[0]
        parts.append(f"**{t['term']}**: {t['short']}" + (f"\n\n{t['more']}" if t.get("more") and mode != "hint" else ""))
    else:
        for w in re.findall(r"[\w.+-]+", q):
            if len(w) >= 2 and (tool := kb.find_tool(w)):
                parts.append(tool_card(tool))
                break
    best, score = search(q, module, lesson)
    if best is not None and score >= 3.0:
        src = f"*From the lesson **{best['lesson'].title}**, {best['section']}:*"
        limit = 500 if parts or mode == "hint" else 900
        parts.append(f"{src}\n\n{_excerpt(best['text'], q, limit)}")
    if not parts:
        titles = [les.title for les in Lesson.objects.filter(track__module=module).order_by("order")[:4]]
        return ("I'm the built-in ShellMentor Guide, not a chat AI, so I answer from this course's lessons, terms and "
                "tool notes. I couldn't match that question. Try naming the idea or tool, for example *what is a "
                f"SIEM?* or *what does grep -c do?*\n\nLessons in {MODULES[module]['name']}: "
                + "; ".join(f"*{t}*" for t in titles) + ".")
    text = "\n\n".join(parts)
    if level == "beginner" and not found_term:
        extra = [t for t in kb.terms_in(text, limit=2)]
        if extra:
            text += "\n\n**New words:** " + " ".join(f"*{t['term']}*: {t['short']}" for t in extra)
    if mode == "hint":
        text += _think(lesson, q)
    return text
