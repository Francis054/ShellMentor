"""Local edition first run: the one-time unlock code creates the first admin."""
import pytest
from rest_framework.test import APIClient

from accounts.models import User

pytestmark = pytest.mark.django_db
CODE = "7f3a9c1e5b2d4f60"
ADMIN = {"unlock_code": CODE, "email": "Ama@Home.gh", "full_name": "Ama Owusu",
         "password": "Kente-Weaver-2026!", "level": "intermediate"}


@pytest.fixture
def local(settings):
    settings.LOCAL_EDITION = True
    settings.SETUP_UNLOCK_CODE = CODE
    settings.LOCAL_RECOMMENDED_MODEL = "qwen2.5:3b"
    return settings


def test_closed_on_the_online_site():
    c = APIClient()
    assert c.get("/api/auth/install/").json() == {"local_edition": False, "needs_install": False, "recommended_model": ""}
    assert c.post("/api/auth/install/", ADMIN, format="json").status_code == 404
    assert not User.objects.exists()


def test_unlock_then_create_the_admin(local):
    c = APIClient()
    assert c.get("/api/auth/install/").json()["needs_install"] is True
    r = c.post("/api/auth/install/", {"unlock_code": "wrong"}, format="json")
    assert r.status_code == 400 and "unlock_code" in r.json()
    assert c.post("/api/auth/install/", {"unlock_code": CODE}, format="json").json() == {"unlocked": True}
    r = c.post("/api/auth/install/", {**ADMIN, "password": "short"}, format="json")
    assert r.status_code == 400 and not User.objects.exists()
    r = c.post("/api/auth/install/", ADMIN, format="json")
    assert r.status_code == 201 and r.json()["is_instructor"] and r.json()["level"] == "intermediate"
    assert r.json()["email"] == "ama@home.gh" and not r.json()["needs_setup"]
    assert c.get("/api/auth/me/").json()["email"] == "ama@home.gh"  # signed in
    # closed for good: the code cannot make a second admin
    c2 = APIClient()
    assert c2.get("/api/auth/install/").json() == {"local_edition": True, "needs_install": False, "recommended_model": ""}
    assert c2.post("/api/auth/install/", {**ADMIN, "email": "x@y.gh"}, format="json").status_code == 404
    assert User.objects.count() == 1


def test_needs_a_code_from_the_installer(local):
    local.SETUP_UNLOCK_CODE = ""
    assert APIClient().get("/api/auth/install/").json()["needs_install"] is False


def test_local_ai_command_points_at_this_computer(local, monkeypatch):
    from django.core.management import call_command

    from llm import providers
    from llm.models import LLMSettings

    monkeypatch.setattr(providers, "list_models", lambda: (True, [{"name": "qwen2.5:3b"}], ""))
    call_command("local_ai", "--ollama", "--model", "qwen2.5:3b")
    s = LLMSettings.load()
    assert s.ollama_url == local.HOST_OLLAMA_URL and s.default_model == "qwen2.5:3b"
    call_command("local_ai", "--lmstudio", "--model", "qwen2.5-3b-instruct")
    s = LLMSettings.load()
    assert s.openai_base_url == local.HOST_LMSTUDIO_URL and s.default_model == "openai:qwen2.5-3b-instruct"
