"""First-run setup without an AI: mark the skills check from keyword groups in
content/placement.yaml, and write the mentor plan from a template."""
from __future__ import annotations

import re

from common.modules import MODULES
from labs.models import Mission
from learning import onboarding

LEVEL_TEXT = {
    "beginner": "You are starting at the beginning, which is the best place to build real skill. We will go one small "
                "step at a time, with plain words and plenty of hints.",
    "intermediate": "You already know the basics, so we will skip the introductions and spend more time in the "
                    "terminal, reading real logs and real tool output.",
    "advanced": "You know your way around. Expect harder missions, fewer hints and more questions back from me "
                "about why, not just how.",
}


def _has(text: str, word: str) -> bool:
    w = word.casefold()
    if re.fullmatch(r"[\w-]+", w) and len(w) <= 4:  # short words must stand alone ("web" not inside "website" is fine either way)
        return re.search(rf"(?<!\w){re.escape(w)}", text) is not None
    return w in text


def mark(answers: dict[str, str]) -> list[dict]:
    grades = []
    for q in onboarding.questions():
        ans = (answers.get(q["key"]) or "").strip()
        if onboarding.is_non_answer(ans):
            grades.append({"points": 0, "feedback": "No answer given, so no points — that's fine, we'll start you on this."})
            continue
        g = q.get("guide") or {}
        groups = g.get("groups") or []
        text = ans.casefold()
        hit = [gr for gr in groups if any(_has(text, str(w)) for w in gr.get("any", []))]
        miss = [gr for gr in groups if gr not in hit]
        pts = 2 if len(hit) >= g.get("full", len(groups) or 1) else 1 if len(hit) >= g.get("part", 1) else 0
        fb = []
        if hit:
            fb.append("You covered " + ", ".join(gr["label"] for gr in hit) + ".")
        if miss:
            fb.append("A full answer also mentions " + ", ".join(gr["label"] for gr in miss) + ".")
        grades.append({"points": pts, "feedback": " ".join(fb)[:300]})
    return grades


def plan(user) -> tuple[str, list[dict]]:
    recs = onboarding.recommended(user)
    level = user.level or "beginner"
    score = (f" Your skills check score was {user.placement_score} out of {user.placement_max}."
             if user.placement_max else "")
    steps = [f"{i}. Read **{r['title']}** ({MODULES[r['module']]['name']}, about {r['minutes']} minutes) and take its quiz."
             for i, r in enumerate(recs[:5], 1)]
    module = recs[0]["module"] if recs else "soc"
    lvl_order = {"beginner": 0, "intermediate": 1, "advanced": 2}
    missions = sorted(Mission.objects.filter(module=module), key=lambda m: (abs(lvl_order.get(m.level, 0) - lvl_order[level]), m.order))
    if missions:
        m = missions[0]
        steps.append(f"{len(steps) + 1}. Do your first hands-on mission: **{m.title}** ({m.minutes} minutes, "
                     f"{m.level}). Type every command yourself, and press **Hint** whenever you need me.")
    md = (
        "## Where you are\n"
        f"{LEVEL_TEXT.get(level, LEVEL_TEXT['beginner'])}{score}\n\n"
        "## Your first week\n" + ("\n".join(steps) or "You have finished every lesson. Pick any mission.") + "\n\n"
        "## How I'll help\n"
        "I'm the built-in ShellMentor Guide. In every mission I give hints in three levels (a nudge, then the idea, "
        "then the full method), explain the output on your screen, and tell you the next step. I never type the "
        "answer for you. When you are ready, you can connect your own AI (on your laptop, or with an API key) for "
        "free-form chat; the Guide stays as a backup."
    )
    return md, recs
