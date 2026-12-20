import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from accounts.models import User
from learning import grading
from learning.models import Lesson, Question, Track

pytestmark = pytest.mark.django_db


@pytest.fixture
def lesson():
    t = Track.objects.create(slug="t", module="pentest", title="T")
    l = Lesson.objects.create(track=t, slug="l1", title="Recon", body_md="# Recon")
    Question.objects.create(lesson=l, key="q1", order=1, kind="mcq", prompt="2+2?", choices=["3", "4"], answer=1)
    Question.objects.create(lesson=l, key="q2", order=2, kind="short", prompt="Why scope?", rubric="authorisation", points=2)
    return l


def client(role="learner"):
    u = User.objects.create_user(f"{role}@t.gh", "Kente-Weaver-2026!", role=role)
    c = APIClient()
    c.force_authenticate(u)
    return u, c


def test_lesson_hides_answers(lesson):
    _, c = client()
    data = c.get("/api/learning/lessons/l1/").json()
    assert "answer" not in data["quiz"][0] and "rubric" not in data["quiz"][1]


def test_quiz_grading_with_stubbed_llm(lesson, monkeypatch):
    from llm.models import LLMSettings

    s = LLMSettings.load()
    s.default_model = "stub"
    s.save()
    monkeypatch.setattr(grading.providers, "chat", lambda *a, **k: 'Sure! {"score": 1.5, "feedback": "Good."}')
    u, c = client()
    q1, q2 = lesson.questions.all()
    r = c.post("/api/learning/lessons/l1/quiz/", {"answers": {str(q1.id): 1, str(q2.id): "need permission"}}, format="json").json()
    assert r["score"] == 2.5 and r["max_score"] == 3 and r["passed"] is True
    p = c.get("/api/learning/progress/").json()
    assert p["lessons_completed"] == 1 and p["streak_days"] == 1


def test_short_answer_without_model_scores_zero(lesson):
    u, c = client()
    q1, q2 = lesson.questions.all()
    r = c.post("/api/learning/lessons/l1/quiz/", {"answers": {str(q1.id): 0, str(q2.id): "x"}}, format="json").json()
    assert r["score"] == 0 and "Not marked" in r["results"][1]["feedback"]


def test_grader_clamps_score(monkeypatch):
    from llm.models import LLMSettings

    s = LLMSettings.load()
    s.default_model = "stub"
    s.save()
    monkeypatch.setattr(grading.providers, "chat", lambda *a, **k: '{"score": 99, "feedback": "x"}')
    assert grading.grade_text("q", "r", "a", 2)[0] == 2


def test_class_view_instructor_only(lesson):
    _, c = client()
    assert c.get("/api/learning/class/").status_code == 403
    _, ci = client("instructor")
    assert ci.get("/api/learning/class/").status_code == 200


def test_load_content_real_curriculum():
    call_command("load_content")
    assert Track.objects.count() == 6
    assert Lesson.objects.count() >= 12
    assert all(l.questions.exists() for l in Lesson.objects.all())
    call_command("load_content")  # idempotent
    assert Track.objects.count() == 6
