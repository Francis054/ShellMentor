import pytest
from rest_framework.test import APIClient

from accounts.models import User
from practice.models import Scenario, Task

pytestmark = pytest.mark.django_db


def test_soc_triage_scoring():
    s = Scenario.objects.create(slug="s", kind="soc", title="S")
    t = Task.objects.create(scenario=s, key="a1", title="Alert", prompt="Triage", fields=[
        {"name": "verdict", "label": "Verdict", "type": "choice", "options": ["true positive", "false positive"]},
        {"name": "technique", "label": "ATT&CK", "type": "text"},
        {"name": "likelihood", "label": "Likelihood", "type": "number"},
    ], expected={"verdict": "true positive", "likelihood": 4}, points={"verdict": 2, "likelihood": 1, "technique": 0})
    u = User.objects.create_user("l@t.gh", "Kente-Weaver-2026!")
    c = APIClient()
    c.force_authenticate(u)
    detail = c.get("/api/practice/scenarios/s/").json()
    assert "expected" not in detail["tasks"][0]
    r = c.post("/api/practice/scenarios/s/submit/", {"answers": {str(t.id): {
        "verdict": "True Positive", "likelihood": 3, "technique": ""}}}, format="json").json()
    assert r["score"] == 2.5 and r["max_score"] == 3
    assert c.get("/api/practice/scenarios/?kind=soc").json()[0]["best_score"] == pytest.approx(83.3)
