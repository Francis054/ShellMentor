import pytest
from rest_framework.test import APIClient

from accounts.models import User
from llm import providers
from llm.models import LLMSettings
from tutor.models import Message

pytestmark = pytest.mark.django_db


def client():
    u = User.objects.create_user("l@t.gh", "Kente-Weaver-2026!")
    c = APIClient()
    c.force_authenticate(u)
    return c


def test_ask_without_model_uses_the_builtin_guide():
    c = client()
    sid = c.post("/api/tutor/sessions/", {"module": "soc"}, format="json").json()["id"]
    body = b"".join(c.post(f"/api/tutor/sessions/{sid}/ask/", {"content": "hi"}, format="json").streaming_content)
    assert b'{"engine": "guide"}' in body and b"built-in" in body and b'"done": true' in body


def test_ask_streams_and_saves(monkeypatch):
    s = LLMSettings.load()
    s.default_model = "stub"
    s.save()
    seen = {}

    def fake_stream(model, messages, temperature=0.4):
        seen["system"] = messages[0]["content"]
        yield "Think about "
        yield "scope."

    monkeypatch.setattr(providers, "chat_stream", fake_stream)  # the server-model path (guide.engine.llm_stream)
    c = client()
    sid = c.post("/api/tutor/sessions/", {"module": "pentest"}, format="json").json()["id"]
    body = b"".join(c.post(f"/api/tutor/sessions/{sid}/ask/", {"content": "How do I start?", "mode": "hint"},
                           format="json").streaming_content).decode()
    assert '"delta": "Think about "' in body and '"done": true' in body
    assert Message.objects.filter(role="assistant", content="Think about scope.").exists()
    assert "Pentest mentor" in seen["system"] and "MODE: HINT" in seen["system"] and "Act 1038" not in seen["system"]


def test_sessions_are_private():
    c = client()
    sid = c.post("/api/tutor/sessions/", {"module": "grc"}, format="json").json()["id"]
    other = User.objects.create_user("o@t.gh", "Kente-Weaver-2026!")
    c2 = APIClient()
    c2.force_authenticate(other)
    assert c2.get(f"/api/tutor/sessions/{sid}/").status_code == 404
