from django.db.models import Avg
from django.utils import timezone

from .grading import grade_text
from .models import Activity, Attempt, Lesson, LessonProgress, touch_activity

PASS_PCT = 70.0


def grade_quiz(user, lesson: Lesson, answers: dict) -> dict:
    results, score, max_score = [], 0.0, 0.0
    for q in lesson.questions.all():
        given = answers.get(str(q.id))
        max_score += q.points
        if q.kind == q.Kind.MCQ:
            try:
                ok = given is not None and int(given) == q.answer
            except (TypeError, ValueError):
                ok = False
            pts = float(q.points) if ok else 0.0
            fb = "Correct." if ok else f"The right answer is: {q.choices[q.answer]}"
        else:
            pts, fb = grade_text(q.prompt, q.rubric, str(given or ""), float(q.points))
            ok = pts >= 0.7 * q.points
        score += pts
        results.append({"question": q.id, "correct": ok, "score": pts, "max": q.points,
                        "feedback": fb, "explanation": q.explanation})
    Attempt.objects.create(user=user, lesson=lesson, answers=answers, results=results, score=score, max_score=max_score)
    pct = 100 * score / max_score if max_score else 100.0
    passed = pct >= PASS_PCT
    prog, _ = LessonProgress.objects.get_or_create(user=user, lesson=lesson)
    prog.best_pct = max(prog.best_pct, pct)
    if passed and not prog.completed_at:
        prog.completed_at = timezone.now()
    prog.save()
    touch_activity(user)
    return {"score": round(score, 2), "max_score": max_score, "passed": passed, "results": results}


def streak_days(user) -> int:
    days = set(Activity.objects.filter(user=user).values_list("day", flat=True))
    today = timezone.localdate()
    cur = today if today in days else today - timezone.timedelta(days=1)
    n = 0
    while cur in days:
        n += 1
        cur -= timezone.timedelta(days=1)
    return n


def quiz_average(user) -> float | None:
    v = LessonProgress.objects.filter(user=user, best_pct__gt=0).aggregate(a=Avg("best_pct"))["a"]
    return round(v, 1) if v is not None else None
