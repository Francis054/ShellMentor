"""Which assistant answers a learner, and streaming the Guide's replies.

Order: the learner's own local model (the browser talks to it), then their own
API key at an AI service (the server calls it), then the server model if an
instructor chose one for the task, then the built-in Guide."""
from __future__ import annotations

import re
import time
from collections.abc import Iterator

from llm import providers

GUIDE = "ShellMentor Guide"


def server_model(task: str) -> str | None:
    try:
        return providers.resolve(task)
    except providers.NoModelChosen:
        return None


def assistant_for(user) -> str:
    """'own', 'api', 'server' or 'guide': what answers this learner in the coach and tutor."""
    if user.has_own_ai:
        return "own"
    if user.has_api_key:
        return "api"
    return "server" if server_model("tutor") or server_model("copilot") else "guide"


DELAY = 0.012  # seconds between pieces (tests set 0)


def llm_stream(user, task: str, messages: list[dict], **kw) -> Iterator[str] | None:
    """Text deltas from the learner's API key, else the server model; None when
    neither is set (the caller then uses the Guide)."""
    if user.has_api_key:
        from llm import byok

        return byok.user_stream(user, messages, **kw)
    if model := server_model(task):
        return providers.chat_stream(model, messages, **kw)
    return None


def model_name(user, task: str) -> str:
    if user.has_api_key:
        from llm import byok

        return byok.model_label(user)
    return server_model(task) or GUIDE


def stream(text: str, delay: float | None = None) -> Iterator[dict]:
    """The Guide's whole answer, sent in small pieces so it reads like the AI's
    replies (and the same client code shows both)."""
    yield {"engine": "guide"}
    delay = DELAY if delay is None else delay
    words = re.findall(r"\S+\s*|\s+", text)
    for i in range(0, len(words), 3):
        yield {"delta": "".join(words[i:i + 3])}
        if delay:
            time.sleep(delay)
    yield {"done": True}
