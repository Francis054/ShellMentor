from django.db.models import Count, Max, Q
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsInstructor
from learning.models import Lesson, LessonProgress, Track
from guide import engine
from guide import setup as guide_setup
from llm.providers import LLMError
from learning import onboarding
from learning.services import grade_quiz, quiz_average, streak_days

from .serializers import LessonSerializer, TrackSerializer


def tracks_for(user):
    return Track.objects.annotate(
        lesson_count=Count("lessons", distinct=True),
        completed_count=Count("lessons__progress", filter=Q(lessons__progress__user=user,
                                                            lessons__progress__completed_at__isnull=False),
                              distinct=True),
    ).order_by("order", "slug")  # Meta.ordering is not applied to aggregate queries


class TrackListView(APIView):
    def get(self, request):
        return Response(TrackSerializer(tracks_for(request.user), many=True).data)


class TrackDetailView(APIView):
    def get(self, request, slug):
        track = get_object_or_404(tracks_for(request.user), slug=slug)
        done = set(LessonProgress.objects.filter(user=request.user, lesson__track=track, completed_at__isnull=False)
                   .values_list("lesson_id", flat=True))
        data = TrackSerializer(track).data
        data["lessons"] = [{"slug": l.slug, "title": l.title, "order": l.order, "minutes": l.minutes,
                            "completed": l.id in done} for l in track.lessons.all()]
        return Response(data)


class LessonView(APIView):
    def get(self, request, slug):
        lesson = get_object_or_404(Lesson.objects.select_related("track").prefetch_related("questions"), slug=slug)
        return Response(LessonSerializer(lesson, context={"request": request}).data)


class QuizSubmitSerializer(serializers.Serializer):
    answers = serializers.DictField(child=serializers.JSONField(), allow_empty=True)

    def validate_answers(self, value):
        for k, v in value.items():
            if isinstance(v, str) and len(v) > 4000:
                raise serializers.ValidationError(f"Answer {k} is too long (4000 characters max).")
        return value


class QuizView(APIView):
    def post(self, request, slug):
        lesson = get_object_or_404(Lesson.objects.prefetch_related("questions"), slug=slug)
        ser = QuizSubmitSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response(grade_quiz(request.user, lesson, ser.validated_data["answers"]))


class ProgressView(APIView):
    def get(self, request):
        u = request.user
        tracks = TrackSerializer(tracks_for(u), many=True).data
        return Response({
            "lessons_completed": LessonProgress.objects.filter(user=u, completed_at__isnull=False).count(),
            "lessons_total": Lesson.objects.count(),
            "quiz_average": quiz_average(u),
            "streak_days": streak_days(u),
            "tracks": [{k: t[k] for k in ("slug", "module", "title", "lesson_count", "completed_count")} for t in tracks],
        })


class ClassView(APIView):
    permission_classes = [IsInstructor]

    def get(self, request):
        from practice.models import Submission

        rows = []
        users = User.objects.filter(role=User.Role.LEARNER).annotate(
            last_active=Max("activity_days__day"),
            lessons_completed=Count("lesson_progress", filter=Q(lesson_progress__completed_at__isnull=False)),
        ).order_by("email")
        for u in users:
            subs = Submission.objects.filter(user=u)
            prac = [s.score / s.max_score * 100 for s in subs if s.max_score]
            rows.append({"id": u.id, "email": u.email, "full_name": u.full_name, "level": u.level,
                         "lessons_completed": u.lessons_completed, "quiz_average": quiz_average(u),
                         "practice_average": round(sum(prac) / len(prac), 1) if prac else None,
                         "last_active": u.last_active})
        return Response(rows)


class PlacementView(APIView):
    """GET the five skills-check questions (no rubrics)."""

    def get(self, request):
        return Response({"questions": onboarding.public_questions(), "points_each": onboarding.POINTS})


class PlacementAnswersSerializer(serializers.Serializer):
    answers = serializers.DictField(child=serializers.CharField(max_length=2000, allow_blank=True))


class PlacementPromptView(APIView):
    """POST the learner's answers; returns the marking prompt for the learner's own AI."""

    def post(self, request):
        ser = PlacementAnswersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response({"messages": onboarding.grade_messages(ser.validated_data["answers"])})


class PlacementResultSerializer(serializers.Serializer):
    raw = serializers.CharField(max_length=8000, allow_blank=True)
    answers = serializers.DictField(child=serializers.CharField(max_length=2000, allow_blank=True), required=False,
                                    default=dict)


class PlacementResultView(APIView):
    """POST the AI's raw marking; the server parses it, stores the score and
    suggests a level. The learner confirms the level in the last setup step."""

    def post(self, request):
        ser = PlacementResultSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        n = len(onboarding.questions())
        grades = onboarding.parse_grades(ser.validated_data["raw"], n)
        if grades is None:
            return Response({"detail": "The AI's marking could not be read. Try again, or skip the check."}, status=422)
        grades = onboarding.apply_floor(grades, ser.validated_data["answers"])
        score, max_score = sum(g["points"] for g in grades), n * onboarding.POINTS
        u = request.user
        u.placement_score, u.placement_max = score, max_score
        u.save(update_fields=["placement_score", "placement_max"])
        return Response({"grades": grades, "score": score, "max": max_score,
                         "suggested_level": onboarding.level_for(score, max_score)})


class PlacementGuideView(APIView):
    """No AI connected: the built-in Guide marks the skills check from keyword
    groups and stores the score, in the same shape as placement/result/."""

    def post(self, request):
        ser = PlacementAnswersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        grades = guide_setup.mark(ser.validated_data["answers"])
        score, max_score = sum(g["points"] for g in grades), len(grades) * onboarding.POINTS
        u = request.user
        u.placement_score, u.placement_max = score, max_score
        u.save(update_fields=["placement_score", "placement_max"])
        return Response({"grades": grades, "score": score, "max": max_score,
                         "suggested_level": onboarding.level_for(score, max_score)})


def _ai_text(user, task: str, messages: list[dict], **kw) -> str | None:
    """A whole reply from the learner's API key or the server model; None if neither is set."""
    deltas = engine.llm_stream(user, task, messages, **kw)
    return None if deltas is None else "".join(deltas)


class PlacementMarkView(APIView):
    """The skills check marked on the server: by the learner's own API key, else
    the server model, else the built-in Guide (also when the AI's marking can't be read)."""

    def post(self, request):
        ser = PlacementAnswersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        answers = ser.validated_data["answers"]
        n = len(onboarding.questions())
        try:
            raw = _ai_text(request.user, "grading", onboarding.grade_messages(answers), temperature=0.1, max_tokens=600)
        except LLMError as exc:
            return Response({"detail": str(exc)}, status=400)
        grades = onboarding.parse_grades(raw, n) if raw else None
        marked_by = engine.model_name(request.user, "grading") if grades else engine.GUIDE
        grades = onboarding.apply_floor(grades, answers) if grades else guide_setup.mark(answers)
        score, max_score = sum(g["points"] for g in grades), n * onboarding.POINTS
        u = request.user
        u.placement_score, u.placement_max = score, max_score
        u.save(update_fields=["placement_score", "placement_max"])
        return Response({"grades": grades, "score": score, "max": max_score, "marked_by": marked_by,
                         "suggested_level": onboarding.level_for(score, max_score)})


class PlanWriteView(APIView):
    """The mentor plan written on the server: by the learner's own API key, else
    the server model, else the built-in Guide."""

    def get(self, request):
        messages, recs = onboarding.plan_messages(request.user)
        try:
            text = _ai_text(request.user, "tutor", messages, max_tokens=900)
        except LLMError as exc:
            return Response({"detail": str(exc)}, status=400)
        written_by = engine.model_name(request.user, "tutor") if text else engine.GUIDE
        if not text:
            text, recs = guide_setup.plan(request.user)
        return Response({"plan_md": text.strip(), "recommended": recs, "written_by": written_by})


class PlanGuideView(APIView):
    """No AI connected: the mentor plan written by the built-in Guide."""

    def get(self, request):
        plan_md, recs = guide_setup.plan(request.user)
        return Response({"plan_md": plan_md, "recommended": recs})


class PlanPromptView(APIView):
    """The prompt for the learner's own AI to write their mentor plan, plus the
    recommended lessons it is built on (shown as links next to the plan)."""

    def get(self, request):
        messages, recs = onboarding.plan_messages(request.user)
        return Response({"messages": messages, "recommended": recs})
