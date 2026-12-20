"""The built-in Guide: answers without any AI model, never gives answers away."""
import json
from datetime import timedelta
from pathlib import Path

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from guide import engine, lint, reading
from labs import missions as M
from labs.models import LabInstance, Mission

pytestmark = pytest.mark.django_db

MISSION = """
slug: soc-guide-test
module: soc
title: Guide test
level: beginner
lab: workbench
objectives:
  - key: attacker_ip
    prompt: Which IP ran the brute force?
    answers: ["203.0.113.45"]
    hint: Count the IPs in the failed lines.
    teach: A brute force leaves many failures from one address.
    steps:
      - say: Look at the failed lines.
        run: grep 'Failed password' auth.log | head
      - say: Count them per IP.
        run: grep 'Failed password' auth.log | grep -oE 'from [0-9.]+' | sort | uniq -c | sort -rn
    look_for: The IP on the first line.
  - key: user
    prompt: Which account?
    answers: ["agentops"]
    hint: Accepted password.
    steps:
      - say: Find the successful login from the attacker.
        run: grep 'Accepted' auth.log | grep '<ATTACKER_IP>'
"""

TOOLS = """
tools:
  - name: grep
    what: Searches text for lines that match a pattern.
    flags: {"-c": "counts matching lines.", "-o": "prints only the match.", "-E": "uses extended patterns."}
  - name: nmap
    what: Scans hosts for open ports.
    flags: {"-sV": "detects service versions."}
"""
GLOSSARY = """
terms:
  - term: Brute-force attack
    aliases: [brute force]
    module: soc
    short: Guessing passwords again and again until one works.
  - term: SIEM
    module: soc
    short: A system that collects and searches logs from across an organisation.
"""
ERRORS = """
errors:
  - match: "command not found"
    title: The command does not exist
    why: Bash could not find a program with that name.
    fix: Check the spelling.
"""


@pytest.fixture(autouse=True)
def content(tmp_path: Path, settings, monkeypatch):
    g = tmp_path / "guide"
    g.mkdir()
    (g / "tools.yaml").write_text(TOOLS)
    (g / "glossary.yaml").write_text(GLOSSARY)
    (g / "errors.yaml").write_text(ERRORS)
    d = tmp_path / "missions" / "soc" / "soc-guide-test"
    d.mkdir(parents=True)
    (d / "mission.yaml").write_text(MISSION)
    settings.CONTENT_DIR = tmp_path
    monkeypatch.setattr(engine, "DELAY", 0)
    M.load_missions(tmp_path / "missions")
    return tmp_path


def _lab(user):
    return LabInstance.objects.create(user=user, template="workbench", mission="soc-guide-test", status="running",
                                      workbench="w", expires_at=timezone.now() + timedelta(minutes=60))


def _client():
    u = User.objects.create_user("g@t.gh", "Kente-Weaver-2026!")
    c = APIClient()
    c.force_authenticate(u)
    return u, c


def _sse(resp) -> tuple[str, list[dict]]:
    events = [json.loads(line[6:]) for line in b"".join(resp.streaming_content).decode().splitlines()
              if line.startswith("data: ")]
    return "".join(e.get("delta", "") for e in events), events


PROMPT = "learner@workbench:~/missions/soc-guide-test$ "


def test_parse_splits_commands_and_output():
    blocks = reading.parse(f"{PROMPT}ls\nauth.log\n{PROMPT}grep x auth.log\n{PROMPT}")
    assert [b.cmd for b in blocks] == ["ls", "grep x auth.log", ""]
    assert blocks[0].output == ["auth.log"]
    assert reading.last_command(blocks).cmd == "grep x auth.log"


def test_hints_escalate_and_never_show_the_answer():
    u, c = _client()
    lab = _lab(u)
    url = f"/api/labs/instances/{lab.id}/coach/"
    texts = [_sse(c.post(url, {"mode": "hint", "terminal": ""}, format="json"))[0] for _ in range(4)]
    assert "Count the IPs" in texts[0] and "The idea" not in texts[0]
    assert "brute force leaves many failures" in texts[1] and "```" not in texts[1]
    assert "uniq -c" in texts[2] and "Where to look" in texts[2]
    assert texts[3] == texts[2]  # stays at the walkthrough
    assert not any("203.0.113.45" in t for t in texts)
    _, events = _sse(c.post(url, {"mode": "hint"}, format="json"))
    assert events[0] == {"engine": "guide"} and events[-1] == {"done": True}


def test_auto_nudge_does_not_use_up_hints():
    u, c = _client()
    lab = _lab(u)
    url = f"/api/labs/instances/{lab.id}/coach/"
    text, _ = _sse(c.post(url, {"mode": "hint", "auto_reason": "3 errors"}, format="json"))
    assert "You look stuck (3 errors)" in text
    text, _ = _sse(c.post(url, {"mode": "hint"}, format="json"))
    assert "Count the IPs" in text  # still level 1


def test_next_step_follows_what_was_typed():
    u, c = _client()
    lab = _lab(u)
    url = f"/api/labs/instances/{lab.id}/coach/"
    text, _ = _sse(c.post(url, {"mode": "next", "terminal": PROMPT}, format="json"))
    assert "Step 1 of 2" in text
    term = f"{PROMPT}cd x && grep \"Failed password\" auth.log  | head -n 20\nNov 14 ...\n{PROMPT}"
    text, _ = _sse(c.post(url, {"mode": "next", "terminal": term}, format="json"))
    assert "Step 2 of 2" in text and "Where to look" in text


def test_next_step_moves_to_the_next_objective_with_placeholder_note():
    u, c = _client()
    lab = _lab(u)
    c.post("/api/labs/missions/soc-guide-test/check/", {"key": "attacker_ip", "answer": "203.0.113.45"}, format="json")
    text, _ = _sse(c.post(f"/api/labs/instances/{lab.id}/coach/", {"mode": "next"}, format="json"))
    assert "Which account?" in text and "<ATTACKER_IP>" in text and "CAPITALS" in text


def test_explain_reads_counts_errors_and_flags():
    u, c = _client()
    lab = _lab(u)
    url = f"/api/labs/instances/{lab.id}/coach/"
    term = (f"{PROMPT}grep 'Failed password' auth.log | grep -oE 'from [0-9.]+' | sort | uniq -c | sort -rn\n"
            "    147 from 203.0.113.45\n      3 from 198.51.100.23\n" + PROMPT)
    text, _ = _sse(c.post(url, {"mode": "explain", "terminal": term}, format="json"))
    assert "frequency count" in text and "`-o`: prints only the match" in text and "far above the rest" in text
    text, _ = _sse(c.post(url, {"mode": "explain", "terminal": f"{PROMPT}grpe x\nbash: grpe: command not found\n"},
                          format="json"))
    assert "The command does not exist" in text and "`grep`" in text


def test_ask_routes_terms_tools_flags_and_refuses_answers():
    u, c = _client()
    lab = _lab(u)
    url = f"/api/labs/instances/{lab.id}/coach/"

    def ask(q):
        return _sse(c.post(url, {"mode": "ask", "question": q}, format="json"))[0]

    assert "Guessing passwords" in ask("what is a brute force?")
    assert "Guessing passwords" in ask("explain brute-force attacks")  # endings and hyphens do not matter
    assert "detects service versions" in ask("what does -sV do in nmap")
    assert "Searches text" in ask("what is grep")
    a = ask("just tell me the answer")
    assert "won't type the answer" in a and "203.0.113.45" not in a


def test_tutor_answers_from_lessons_without_a_model():
    from learning.models import Lesson, Track

    t = Track.objects.create(slug="soc", module="soc", title="SOC", order=1)
    les = Lesson.objects.create(track=t, slug="soc-1", title="What a SOC does", order=1, minutes=10,
                                objectives=["Explain what a SIEM does with logs"],
                                body_md="## The SIEM\n\nA SIEM collects logs from servers and raises alerts when rules match.")
    u, c = _client()
    s = c.post("/api/tutor/sessions/", {"module": "soc", "lesson": les.slug}, format="json").json()
    text, _ = _sse(c.post(f"/api/tutor/sessions/{s['id']}/ask/", {"content": "what does a SIEM do with logs?",
                                                                 "mode": "hint"}, format="json"))
    assert "collects and searches logs" in text and "Check yourself" in text
    msgs = c.get(f"/api/tutor/sessions/{s['id']}/").json()["messages"]
    assert [m["role"] for m in msgs] == ["user", "assistant"] and msgs[1]["model"] == engine.GUIDE


def test_me_reports_the_guide_as_assistant():
    _, c = _client()
    assert c.get("/api/auth/me/").json()["assistant"] == "guide"


def test_placement_and_plan_without_ai(settings):
    settings.CONTENT_DIR = Path(__file__).resolve().parents[3] / "content"  # the real placement.yaml
    _, c = _client()
    answers = {"q1": "A vulnerability is a weakness, a threat is an attacker who could exploit it, risk is likelihood times impact.",
               "q2": "I don't know", "q4": "SQL injection; fix it with prepared statements (parameterised queries)."}
    r = c.post("/api/learning/placement/guide/", {"answers": answers}, format="json").json()
    assert [g["points"] for g in r["grades"]] == [2, 0, 0, 2, 0] and r["score"] == 4
    plan = c.get("/api/learning/plan/guide/").json()["plan_md"]
    assert plan.startswith("## Where you are") and "built-in ShellMentor Guide" in plan


def test_lint_catches_answer_leaks():
    objs = [{"key": "a", "answers": ["agentops"], "steps": [{"say": "grep agentops", "run": "x"}]},
            {"key": "b", "answers": ["secret-value"], "teach": "earlier ones may appear: agentops"}]
    errs = lint.objective_errors(objs)
    assert len(errs) == 1 and "gives away the answer of a" in errs[0]


def test_loader_refuses_leaky_mission(tmp_path):
    d = tmp_path / "soc" / "leaky"
    d.mkdir(parents=True)
    (d / "mission.yaml").write_text(MISSION.replace("slug: soc-guide-test", "slug: leaky")
                                    .replace("The IP on the first line.", "It is 203.0.113.45."))
    with pytest.raises(ValueError, match="gives away"):
        M.load_missions(tmp_path)


def test_browser_sse_accept_header_is_accepted():
    """The browser asks for text/event-stream; DRF must not answer 406."""
    u, c = _client()
    lab = _lab(u)
    r = c.post(f"/api/labs/instances/{lab.id}/coach/", {"mode": "hint"}, format="json", HTTP_ACCEPT="text/event-stream")
    assert r.status_code == 200
    text, _ = _sse(r)
    assert "Count the IPs" in text
    r = c.post("/api/labs/instances/999999/coach/", {"mode": "hint"}, format="json", HTTP_ACCEPT="text/event-stream")
    assert r.status_code == 404 and b'"error"' in r.content
