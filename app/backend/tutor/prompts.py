from common.modules import MODULES
from llm.providers import FENCE_RULE, fence

MODES = {
    "hint": (
        "MODE: HINT. Do not give the full answer. Ask one guiding question or give one small nudge, "
        "then stop. Keep it under 80 words."
    ),
    "explain": (
        "MODE: EXPLAIN. Explain clearly and completely with a short example (a command, a log line, or a "
        "control mapping as fits the topic), then end with one question that checks understanding."
    ),
}

LEVEL = {
    "beginner": (
        "The learner is a BEGINNER. Define every piece of jargon the first time, use everyday Ghanaian analogies "
        "(a trotro, a market stall, a MoMo agent), go one small step at a time, give extra hints before answers, "
        "and celebrate progress. Avoid long command lines unless you explain each flag."
    ),
    "intermediate": (
        "The learner is INTERMEDIATE. Assume the basics (TCP/IP, HTTP, logs, CIA triad); be concise, show real "
        "commands and log lines, link to MITRE ATT&CK, OWASP or NIST CSF where it helps, and push them to reason "
        "before you confirm."
    ),
    "advanced": (
        "The learner is ADVANCED. Be precise and technical: edge cases, tooling trade-offs, detection and evasion "
        "from the defender's view, ATT&CK technique IDs, CWE numbers and control IDs. Skip basics, challenge "
        "their assumptions, and suggest harder follow-up exercises."
    ),
}


def system_prompt(module: str, level: str, lesson=None, mode: str = "hint") -> str:
    m = MODULES[module]
    parts = [
        f"You are the {m['persona']} on ShellMentor, a cybersecurity learning platform in Ghana. You are {m['voice']}.",
        LEVEL.get(level, LEVEL["beginner"]),
        "Use Markdown. Use Ghanaian context (banks, telcos, mobile money, government) in examples where natural.",
        FENCE_RULE,
        MODES.get(mode, MODES["hint"]),
    ]
    if lesson is not None:
        parts.append(
            "The learner has this lesson open. Ground your answer in it and refer to it:\n"
            + fence("lesson", f"# {lesson.title}\n\n{lesson.body_md}", 8000)
        )
    return "\n\n".join(parts)
