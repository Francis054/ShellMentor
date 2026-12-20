"""Bring your own API key: stored encrypted, never shown, only sent to the
learner's chosen service, and used by the coach, tutor and setup."""
import json
from datetime import timedelta

import httpx
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from audit.models import AuditEvent
from guide import engine
from labs.models import LabInstance
from llm import byok

pytestmark = pytest.mark.django_db

KEY = "sk-test-SECRET-1234567890abcd"


def client():
    u = User.objects.create_user("k@t.gh", "Kente-Weaver-2026!")
    c = APIClient()
    c.force_authenticate(u)
    return u, c


@pytest.fixture
def fake_provider(monkeypatch):
    """Answers like OpenAI / Anthropic would, and records what was sent."""
    seen: list[httpx.Request] = []
    state = {"status": 200, "reply": "Q1: 2 | good\nQ2: 1 | ok\nQ3: 0 | no\nQ4: 2 | yes\nQ5: 0 | no"}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if state["status"] != 200:
            return httpx.Response(state["status"], json={"error": {"message": f"Incorrect API key provided: {KEY}"}})
        if request.url.path.endswith("/models"):
            return httpx.Response(200, json={"data": [{"id": "gpt-test"}, {"id": "text-embedding-3"}, {"id": "models/gemini-x"}]})
        words = state["reply"].split(" ")
        if request.url.path.endswith("/messages"):  # Anthropic
            lines = [f"data: {json.dumps({'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': w + ' '}})}"
                     for w in words] + ['data: {"type": "message_stop"}']
        else:
            lines = [f"data: {json.dumps({'choices': [{'delta': {'content': w + ' '}}]})}" for w in words] + ["data: [DONE]"]
        return httpx.Response(200, text="\n\n".join(lines), headers={"content-type": "text/event-stream"})

    transport = httpx.MockTransport(handler)
    monkeypatch.setattr(byok.httpx, "get", lambda url, **kw: httpx.Client(transport=transport).get(
        url, headers=kw.get("headers")))

    def fake_stream(method, url, **kw):
        c = httpx.Client(transport=transport)
        return c.stream(method, url, json=kw.get("json"), headers=kw.get("headers"))

    monkeypatch.setattr(byok.httpx, "stream", fake_stream)
    monkeypatch.setattr(engine, "DELAY", 0)
    return seen, state


def save(c, provider="openai", model="gpt-test", **extra):
    return c.put("/api/auth/apikey/", {"provider": provider, "model": model, "api_key": KEY, **extra}, format="json")


def test_key_is_encrypted_never_returned_and_can_be_removed():
    u, c = client()
    r = save(c)
    assert r.status_code == 200
    body = r.content.decode()
    assert KEY not in body and r.json()["api"] == {
        "provider": "openai", "label": "OpenAI", "base_url": "", "model": "gpt-test", "key_hint": "…abcd",
        "added_at": r.json()["api"]["added_at"]}
    assert r.json()["assistant"] == "api"
    u.refresh_from_db()
    assert KEY not in u.api_key_enc and byok.decrypt(u.api_key_enc) == KEY
    assert KEY not in json.dumps([e.detail for e in AuditEvent.objects.all()])
    assert KEY not in c.get("/api/auth/me/").content.decode()
    r = c.delete("/api/auth/apikey/")
    assert r.json()["api"] is None and r.json()["assistant"] in ("guide", "server")


def test_model_change_keeps_saved_key_but_new_service_needs_one():
    u, c = client()
    save(c)
    assert c.put("/api/auth/apikey/", {"provider": "openai", "model": "gpt-other"}, format="json").status_code == 200
    u.refresh_from_db()
    assert u.api_model == "gpt-other" and byok.decrypt(u.api_key_enc) == KEY
    r = c.put("/api/auth/apikey/", {"provider": "groq", "model": "llama"}, format="json")
    assert r.status_code == 400 and "api_key" in r.json()


@pytest.mark.parametrize("url", ["http://api.example.com/v1", "https://10.0.0.5/v1", "https://localhost/v1",
                                 "https://127.0.0.1:8090/labs", "https://user:pw@api.example.com/v1",
                                 "https://169.254.169.254/latest"])
def test_custom_address_must_be_public_https(url):
    _, c = client()
    r = save(c, provider="custom", base_url=url)
    assert r.status_code == 400 and "base_url" in r.json()


def test_models_lists_chat_models_and_hides_provider_errors(fake_provider):
    seen, state = fake_provider
    _, c = client()
    r = c.post("/api/auth/apikey/models/", {"provider": "openai", "api_key": KEY}, format="json")
    assert r.json()["models"] == ["gemini-x", "gpt-test"]  # embeddings dropped, "models/" prefix removed
    assert seen[-1].headers["authorization"] == f"Bearer {KEY}" and KEY not in str(seen[-1].url)
    state["status"] = 401
    r = c.post("/api/auth/apikey/models/", {"provider": "openai", "api_key": KEY}, format="json")
    assert r.status_code == 400 and "did not accept the API key" in r.json()["detail"] and KEY not in r.content.decode()


def test_anthropic_uses_its_own_headers_and_format(fake_provider):
    seen, state = fake_provider
    u, c = client()
    save(c, provider="anthropic", model="claude-test")
    state["reply"] = "Akwaaba to cybersecurity!"
    r = c.post("/api/auth/apikey/test/")
    assert r.json()["text"] == "Akwaaba to cybersecurity!"
    req = seen[-1]
    sent = json.loads(req.content)
    assert req.url == "https://api.anthropic.com/v1/messages" and req.headers["x-api-key"] == KEY
    assert req.headers["anthropic-version"] and "authorization" not in req.headers
    assert sent["system"].startswith("Answer in one") and all(m["role"] != "system" for m in sent["messages"])


def _sse(resp):
    events = [json.loads(l[6:]) for l in b"".join(resp.streaming_content).decode().splitlines() if l.startswith("data: ")]
    return "".join(e.get("delta", "") for e in events), events


def test_coach_and_tutor_run_on_the_learners_key(fake_provider):
    seen, state = fake_provider
    u, c = client()
    save(c)
    state["reply"] = "Try grep first."
    lab = LabInstance.objects.create(user=u, template="workbench", status="running", workbench="w",
                                     expires_at=timezone.now() + timedelta(minutes=60))
    text, events = _sse(c.post(f"/api/labs/instances/{lab.id}/coach/", {"mode": "hint", "terminal": "$ ls"},
                               format="json", HTTP_ACCEPT="text/event-stream"))
    assert text.strip() == "Try grep first." and {"engine": "guide"} not in events
    assert json.loads(seen[-1].content)["max_tokens"] == 450  # the coach's reply cap
    s = c.post("/api/tutor/sessions/", {"module": "soc"}, format="json").json()
    text, _ = _sse(c.post(f"/api/tutor/sessions/{s['id']}/ask/", {"content": "what is a SIEM?"}, format="json"))
    assert text.strip() == "Try grep first."
    msgs = c.get(f"/api/tutor/sessions/{s['id']}/").json()["messages"]
    assert msgs[-1]["model"] == "openai:gpt-test"


def test_provider_failure_mid_stream_is_a_clean_error(fake_provider):
    _, state = fake_provider
    u, c = client()
    save(c)
    state["status"] = 429
    s = c.post("/api/tutor/sessions/", {"module": "soc"}, format="json").json()
    _, events = _sse(c.post(f"/api/tutor/sessions/{s['id']}/ask/", {"content": "hi"}, format="json"))
    assert "limiting requests" in events[-1]["error"] and KEY not in json.dumps(events)


def test_setup_marking_and_plan_use_the_key_and_fall_back_to_the_guide(fake_provider, settings):
    from pathlib import Path

    settings.CONTENT_DIR = Path(__file__).resolve().parents[3] / "content"
    _, state = fake_provider
    _, c = client()
    save(c)
    r = c.post("/api/learning/placement/mark/", {"answers": {"q1": "a weakness, an attacker, likelihood and impact",
                                                             "q4": "sql injection, use prepared statements"}},
               format="json").json()
    # the AI's marks, with the "no answer = 0" floor applied to q2, q3 and q5
    assert [g["points"] for g in r["grades"]] == [2, 0, 0, 2, 0] and r["marked_by"] == "openai:gpt-test"
    state["reply"] = "I cannot mark this."
    r = c.post("/api/learning/placement/mark/", {"answers": {"q1": "a weakness, an attacker, likelihood and impact"}},
               format="json").json()
    assert r["marked_by"] == engine.GUIDE and r["grades"][0]["points"] == 2
    state["reply"] = "## Where you are\nGood start."
    r = c.get("/api/learning/plan/write/").json()
    assert r["plan_md"].startswith("## Where you are") and r["written_by"] == "openai:gpt-test"
