import pytest
from rest_framework.test import APIClient

from accounts.models import User

pytestmark = pytest.mark.django_db
STRONG = "Kente-Weaver-2026!"


def client():
    return APIClient(enforce_csrf_checks=False)


def test_signup_requires_terms():
    r = client().post("/api/auth/signup/", {"email": "a@b.gh", "full_name": "Ama", "password": STRONG, "accepted_terms": False}, format="json")
    assert r.status_code == 400
    assert "accepted_terms" in r.json()


def test_signup_login_me_logout():
    c = client()
    r = c.post("/api/auth/signup/", {"email": "Kofi@Example.gh", "full_name": "Kofi", "password": STRONG, "accepted_terms": True}, format="json")
    assert r.status_code == 201
    assert r.json()["email"] == "kofi@example.gh"
    assert r.json()["role"] == "learner"
    assert User.objects.get().accepted_terms_at is not None
    assert c.get("/api/auth/me/").status_code == 200
    assert c.post("/api/auth/logout/").status_code == 204
    assert c.get("/api/auth/me/").status_code == 403
    r = c.post("/api/auth/login/", {"email": "kofi@example.gh", "password": STRONG}, format="json")
    assert r.status_code == 200


def test_bad_login():
    User.objects.create_user("x@y.gh", STRONG)
    r = client().post("/api/auth/login/", {"email": "x@y.gh", "password": "wrong"}, format="json")
    assert r.status_code == 400


def test_role_not_self_editable():
    u = User.objects.create_user("x@y.gh", STRONG)
    c = client()
    c.force_authenticate(u)
    c.patch("/api/auth/me/", {"role": "instructor", "level": "advanced"}, format="json")
    u.refresh_from_db()
    assert u.role == "learner" and u.level == "advanced"
