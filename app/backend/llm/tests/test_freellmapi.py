"""FreeLLMAPI (local edition's free cloud AI): listing, the stored key, errors, the command."""
import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from accounts.models import User
from audit.models import AuditEvent
from llm import providers
from llm.models import LLMSettings

pytestmark = pytest.mark.django_db

FREE = "http://freellmapi:3001/v1"
KEY = "freellmapi-unified-key-abcd1234"


def make(role="instructor"):
    u = User.objects.create_user(f"{role}@t.gh", "Kente-Weaver-2026!", role=role)
    c = APIClient()
    c.force_authenticate(u)
    return c


class R:
    def __init__(self, data, status=200):
        self.data, self.status_code = data, status

    def raise_for_status(self):
        if self.status_code >= 400:
            raise providers.httpx.HTTPStatusError("x", request=None, response=None)

    def json(self):
        return self.data


@pytest.fixture
def free(settings):
    settings.FREELLMAPI_URL = FREE
    return settings


def test_source_offered_only_when_configured(settings):
    c = make("learner")
    settings.FREELLMAPI_URL = ""
    assert [s["key"] for s in c.get("/api/llm/status/").json()["openai_sources"]] == ["lmstudio"]
    settings.FREELLMAPI_URL = FREE
    src = c.get("/api/llm/status/").json()["openai_sources"]
    assert src[-1]["key"] == "freellmapi" and src[-1]["dashboard"] and src[-1]["needs_key"]


def test_key_is_encrypted_never_returned_nor_audited(free, monkeypatch):
    monkeypatch.setattr(providers, "list_models", lambda: (True, [], ""))
    c = make()
    body = {"default_model": "openai:auto", "task_models": {}, "ollama_url": "", "openai_base_url": FREE,
            "openai_api_key": KEY}
    r = c.put("/api/llm/settings/", body, format="json")
    assert r.status_code == 200
    s = LLMSettings.load()
    assert s.openai_api_key() == KEY and KEY not in s.openai_api_key_enc
    assert KEY not in r.content.decode() and r.json()["has_openai_key"] and r.json()["openai_key_hint"] == "…1234"
    assert KEY not in c.get("/api/llm/status/").content.decode()
    ev = AuditEvent.objects.filter(action="llm.settings").last()
    assert KEY not in str(ev.__dict__) and "1234" not in str(ev.__dict__)

    # Saving again without a key keeps it; clear removes it.
    del body["openai_api_key"]
    c.put("/api/llm/settings/", body, format="json")
    assert LLMSettings.load().openai_api_key() == KEY
    c.put("/api/llm/settings/", body | {"clear_openai_api_key": True}, format="json")
    assert LLMSettings.load().openai_api_key() == ""


def test_learner_cannot_set_key(free):
    body = {"default_model": "", "task_models": {}, "ollama_url": "", "openai_base_url": FREE, "openai_api_key": KEY}
    assert make("learner").put("/api/llm/settings/", body, format="json").status_code == 403
    assert LLMSettings.load().openai_api_key() == ""


def test_listing_uses_available_auto_first_and_hides_non_chat(free, monkeypatch):
    s = LLMSettings.load()
    s.openai_base_url = FREE
    s.set_openai_api_key(KEY)
    s.save()
    seen = {}

    def fake_get(url, params=None, headers=None, **kw):
        if url.endswith("/api/tags"):
            return R({"models": []})
        seen.update(url=url, params=params, auth=(headers or {}).get("Authorization"))
        return R({"data": [{"id": "llama-3.3-70b-versatile"}, {"id": "gemini-2.5-flash"},
                           {"id": "text-embedding-004"}, {"id": "whisper-large-v3"}, {"id": "flux-1-schnell"},
                           {"id": "some-image-model", "type": "image"}, {"id": "auto"}]})

    monkeypatch.setattr(providers.httpx, "get", fake_get)
    reachable, models, _ = providers.list_models()
    names = [m["name"] for m in models]
    assert reachable
    assert seen == {"url": FREE + "/models", "params": {"available": "true"}, "auth": f"Bearer {KEY}"}
    assert names == ["openai:auto", "openai:auto:smart", "openai:auto:fast",
                     "openai:llama-3.3-70b-versatile", "openai:gemini-2.5-flash"]
    assert {m["family"] for m in models} == {"FreeLLMAPI"}


def test_listing_bad_key_says_so(free, monkeypatch):
    s = LLMSettings.load()
    s.openai_base_url = FREE
    s.save()
    monkeypatch.setattr(providers.httpx, "get",
                        lambda url, **kw: R({"models": []}) if url.endswith("/api/tags") else R({}, 401))
    reachable, models, error = providers.list_models()
    assert not models and "rejected the key" in error


@pytest.mark.parametrize("status,text", [(429, "free AI limit"), (401, "rejected the key"), (500, "error 500")])
def test_chat_errors_are_plain_and_never_echo_the_body(free, monkeypatch, status, text):
    s = LLMSettings.load()
    s.openai_base_url = FREE
    s.set_openai_api_key(KEY)
    s.save()

    class Stream:
        status_code = status
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return f"bad key {KEY}".encode()

    monkeypatch.setattr(providers.httpx, "stream", lambda *a, **kw: Stream())
    with pytest.raises(providers.LLMError) as exc:
        providers.chat("openai:auto", [{"role": "user", "content": "hi"}])
    assert text in str(exc.value) and KEY not in str(exc.value)


def test_local_ai_command(free, monkeypatch):
    monkeypatch.setattr(providers, "list_models", lambda: (True, [], ""))
    monkeypatch.delenv("FREELLMAPI_KEY", raising=False)
    call_command("local_ai", "--freellmapi")
    s = LLMSettings.load()
    assert s.openai_base_url == FREE and s.default_model == "openai:auto" and not s.openai_api_key_enc
    monkeypatch.setenv("FREELLMAPI_KEY", KEY)
    call_command("local_ai", "--freellmapi")
    assert LLMSettings.load().openai_api_key() == KEY


def test_local_ai_command_needs_the_service(settings):
    settings.FREELLMAPI_URL = ""
    with pytest.raises(Exception, match="FREELLMAPI_URL"):
        call_command("local_ai", "--freellmapi")


def test_no_ready_models_offers_nothing_and_says_why(free, monkeypatch):
    s = LLMSettings.load()
    s.openai_base_url = FREE
    s.save()
    monkeypatch.setattr(providers.httpx, "get",
                        lambda url, **kw: R({"models": []}) if url.endswith("/api/tags") else R({"data": []}))
    reachable, models, error = providers.list_models()
    assert reachable and not models and "no free model ready" in error
