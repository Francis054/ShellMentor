from learning.grading import grade_text
from learning.models import touch_activity

from .models import Scenario, Submission


def _norm(v) -> str:
    return str(v).strip().lower()


def _matches(given, expected) -> bool:
    options = expected if isinstance(expected, list) else [expected]
    return _norm(given) in {_norm(o) for o in options}


def _number_score(given, expected, pts) -> float:
    """Numbers (e.g. likelihood 1-5) get full marks if exact, half if off by one."""
    try:
        diff = abs(float(given) - float(expected))
    except (TypeError, ValueError):
        return 0.0
    return pts if diff == 0 else pts / 2 if diff <= 1 else 0.0


def grade_submission(user, scenario: Scenario, answers: dict) -> dict:
    results, total, max_total = [], 0.0, 0.0
    for task in scenario.tasks.all():
        given = answers.get(str(task.id)) or {}
        t_score, t_max, notes = 0.0, 0.0, []
        for fld in task.fields:
            name = fld["name"]
            pts = float(task.points.get(name, 1))
            t_max += pts
            value = given.get(name)
            if fld["type"] == "text":
                s, fb = grade_text(f"{task.title}: {fld['label']}\n{task.prompt}", task.rubric, str(value or ""), pts)
                t_score += s
                notes.append(f"**{fld['label']}** — {fb}")
            elif name in task.expected:
                exp = task.expected[name]
                if fld["type"] == "number":
                    s = _number_score(value, exp, pts)
                else:
                    s = pts if _matches(value, exp) else 0.0
                t_score += s
                if s < pts:
                    shown = exp if not isinstance(exp, list) else " or ".join(map(str, exp))
                    notes.append(f"**{fld['label']}** — you said *{value or '—'}*, expected *{shown}*.")
            else:
                t_score += pts if value not in (None, "") else 0.0
        if not notes:
            notes.append("All correct. Well done.")
        total += t_score
        max_total += t_max
        results.append({"task": task.id, "score": round(t_score, 2), "max": t_max,
                        "feedback": "\n\n".join(notes), "expected": task.expected})
    Submission.objects.create(user=user, scenario=scenario, answers=answers, results=results,
                              score=total, max_score=max_total)
    touch_activity(user)
    return {"score": round(total, 2), "max_score": max_total, "results": results}
