"""Grading shared by quizzes and practice: exact keys where possible, the AI
only for free text, always against a written rubric."""
from __future__ import annotations

import json
import re

from llm import providers

GRADER_SYSTEM = (
    "You are a strict but encouraging cybersecurity instructor marking a learner's answer against a rubric. "
    + providers.FENCE_RULE
    + " Reply with ONLY a JSON object: {\"score\": <number between 0 and MAX>, \"feedback\": \"<2-3 sentences: "
    "what was right, what was missing, one tip>\"}."
)


def _parse(raw: str, max_points: float) -> tuple[float, str]:
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        raise ValueError("no JSON")
    obj = json.loads(m.group(0))
    score = float(obj.get("score", 0))
    return max(0.0, min(max_points, score)), str(obj.get("feedback", "")).strip()[:1200]


def grade_text(question: str, rubric: str, answer: str, max_points: float = 1.0) -> tuple[float, str]:
    """Returns (score, feedback). Never raises: a missing model or a bad reply
    gives score 0 and a message saying so (the attempt is kept)."""
    if not answer or not answer.strip():
        return 0.0, "No answer given."
    try:
        model = providers.resolve("grading")
    except providers.NoModelChosen as exc:
        return 0.0, f"Not marked: {exc}"
    messages = [
        {"role": "system", "content": GRADER_SYSTEM.replace("MAX", str(max_points))},
        {"role": "user", "content": (
            f"QUESTION:\n{question}\n\nRUBRIC (what a full-marks answer contains):\n{rubric}\n\n"
            f"MAX POINTS: {max_points}\n\nLEARNER ANSWER:\n{providers.fence('learner_answer', answer, 4000)}"
        )},
    ]
    for _ in range(2):
        try:
            return _parse(providers.chat(model, messages, temperature=0.0), max_points)
        except (ValueError, json.JSONDecodeError):
            continue
        except providers.LLMError as exc:
            return 0.0, f"Not marked: {exc}"
    return 0.0, "Not marked: the AI marker gave an unreadable reply. Try again."
