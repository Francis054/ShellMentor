"""Hands-on missions: loading from content/missions, checking answers, terminal
tickets, and the AI coach prompt."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import time
from pathlib import Path

import yaml
from django.conf import settings
from django.db import transaction

from common.modules import MODULES
from guide.lint import objective_errors
from llm.providers import FENCE_RULE, fence
from tutor.prompts import LEVEL

from .catalog import TEMPLATES
from .models import Mission, Objective

LEVELS = ("beginner", "intermediate", "advanced")


# ------------------------------------------------------------------ loading
def _clean_regex(pattern: str) -> str:
    """Accept '(?i)' anywhere (we always match case-insensitively)."""
    pattern = (pattern or "").replace("(?i)", "")
    if pattern:
        re.compile(pattern)
    return pattern


@transaction.atomic
def load_missions(root: Path) -> int:
    count = 0
    for path in sorted(root.glob("*/*/mission.yaml")):
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        slug = data["slug"]
        if data["module"] not in MODULES:
            raise ValueError(f"{path}: unknown module {data['module']}")
        if data.get("lab", "workbench") not in TEMPLATES:
            raise ValueError(f"{path}: unknown lab {data.get('lab')}")
        m, _ = Mission.objects.update_or_create(slug=slug, defaults={
            "module": data["module"], "title": data["title"], "level": data.get("level", "beginner"),
            "lab": data.get("lab", "workbench"), "minutes": int(data.get("minutes", 30)),
            "order": int(data.get("order", 0)), "summary": data.get("summary", ""),
            "brief_md": data.get("brief_md", ""),
        })
        if errs := objective_errors(data.get("objectives") or []):
            raise ValueError(f"{path}: " + "; ".join(errs))
        keys = []
        for i, o in enumerate(data.get("objectives", []), 1):
            answers = [str(a) for a in (o.get("answers") or [])]
            regex = _clean_regex(o.get("answer_regex", ""))
            if not answers and not regex:
                raise ValueError(f"{path}: objective {o.get('key')} has no answer")
            Objective.objects.update_or_create(mission=m, key=o["key"], defaults={
                "order": i, "prompt": o["prompt"], "answers": answers, "answer_regex": regex,
                "points": int(o.get("points", 10)), "hint": o.get("hint", ""),
                "teach": (o.get("teach") or "").strip(), "look_for": (o.get("look_for") or "").strip(),
                "steps": [{"say": str(s.get("say", "")).strip(), "run": str(s.get("run", "") or "").strip()}
                          for s in (o.get("steps") or [])],
            })
            keys.append(o["key"])
        m.objectives.exclude(key__in=keys).delete()
        count += 1
    return count


# ------------------------------------------------------------------ checking
def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip()).casefold()


def is_correct(obj: Objective, answer: str) -> bool:
    a = _norm(answer)
    if not a:
        return False
    if any(_norm(x) == a for x in obj.answers):
        return True
    if obj.answer_regex:
        return re.fullmatch(obj.answer_regex, answer.strip(), flags=re.I) is not None
    return False


# ------------------------------------------------------------------ terminal tickets
def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def mint_ticket(lab_id: int, user_id: int, ttl: int = 60) -> str:
    secret = settings.TERM_TICKET_SECRET.encode()
    if not secret:
        raise RuntimeError("TERM_TICKET_SECRET is not configured")
    body = _b64(json.dumps({"lab": str(lab_id), "uid": user_id, "exp": int(time.time()) + ttl}).encode())
    return f"{body}.{_b64(hmac.new(secret, body.encode(), hashlib.sha256).digest())}"


# ------------------------------------------------------------------ coach
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*(\x07|\x1b\\)|\x1b[()][0-9A-Za-z]|[\x00-\x08\x0b-\x1f\x7f]")

# Small local models (3B) drift and repeat; keep replies short, about ONE objective.
COACH_MAX_TOKENS = 450

COACH_MODES = {
    "hint": "MODE: HINT. One small nudge or one guiding question about the next step for the current objective "
            "only. No full solution. At most 3 sentences.",
    "explain": "MODE: EXPLAIN. Explain what the latest output in the terminal shows, pointing at specific lines, "
               "and what it means for the mission. Under 200 words.",
    "next": "MODE: NEXT STEP. Suggest the next one or two commands to type, exactly as they should be typed, "
            "each with one line on why. Under 150 words.",
    "ask": "MODE: ANSWER. Answer the learner's question about their terminal work. Under 200 words.",
}


def clean_terminal(text: str, limit: int = 6000) -> str:
    text = ANSI.sub("", (text or "").replace("\r\n", "\n").replace("\r", "\n"))
    lines = [ln.rstrip() for ln in text.split("\n")]
    out, blank = [], 0
    for ln in lines:  # squeeze runs of blank lines
        blank = blank + 1 if not ln else 0
        if blank <= 1:
            out.append(ln)
    return "\n".join(out)[-limit:]


def coach_messages(user, lab, mission: Mission | None, question: str, mode: str, terminal: str,
                   solved: set[str]) -> list[dict]:
    module = mission.module if mission else "pentest"
    m = MODULES[module]
    system = " ".join([
        f"You are the {m['persona']} on ShellMentor, coaching a learner who is typing in a real Linux terminal "
        "(bash on the 'workbench' machine) inside an isolated practice lab.",
        LEVEL.get(user.level, LEVEL["beginner"]),
        "The learner runs every command themselves; you never claim to have run anything. Base what you say on the "
        "terminal transcript. Suggest commands as copy-ready Markdown code blocks. Help them find the mission "
        "answers themselves rather than stating them.",
        FENCE_RULE,
        COACH_MODES.get(mode, COACH_MODES["ask"]),
    ])
    parts = []
    current = None
    if mission:
        objectives = list(mission.objectives.all())
        current = next((o for o in objectives if o.key not in solved), None)
        objs = "\n".join(f"- [{'x' if o.key in solved else ' '}] {o.prompt}" for o in objectives)
        parts.append(f"Mission: {mission.title} ({mission.level}).\nObjectives:\n{objs}\n"
                     + fence("mission_brief", mission.brief_md, 3000))
    targets = ", ".join(f"{t['name']}:{t['port']}" for t in lab.targets) or "none (files in ~/missions)"
    parts.append(f"Lab targets: {targets}. Tools: see /opt (nuclei templates, wordlists) and the usual CLI tools.")
    parts.append("Terminal (most recent at the bottom):\n" + fence("terminal", clean_terminal(terminal), 6500))
    parts.append("Learner's question:\n" + fence("question", question or "(none — follow the mode)", 2000))
    focus = (f"Current objective (help with this one only): {current.prompt}" if current
             else "All objectives are solved: congratulate briefly and suggest what to explore next.")
    parts.append(f"{focus}\n{COACH_MODES.get(mode, COACH_MODES['ask'])} Do not list the other objectives. Do not repeat yourself.")
    return [{"role": "system", "content": system}, {"role": "user", "content": "\n\n".join(parts)}]
