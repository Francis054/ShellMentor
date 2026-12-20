from django.db.models import Count, Max
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from practice.models import Scenario, Submission
from practice.services import grade_submission


class ScenarioListView(APIView):
    def get(self, request):
        qs = Scenario.objects.annotate(task_count=Count("tasks")).order_by("kind", "order", "slug")
        if k := request.query_params.get("kind"):
            qs = qs.filter(kind=k)
        best = dict(Submission.objects.filter(user=request.user).values("scenario_id")
                    .annotate(b=Max("score")).values_list("scenario_id", "b"))
        maxes = dict(Submission.objects.filter(user=request.user).values_list("scenario_id", "max_score"))
        return Response([{
            "slug": s.slug, "kind": s.kind, "title": s.title, "summary": s.summary, "difficulty": s.difficulty,
            "task_count": s.task_count,
            "best_score": round(100 * best[s.id] / maxes[s.id], 1) if s.id in best and maxes.get(s.id) else None,
        } for s in qs])


class ScenarioDetailView(APIView):
    def get(self, request, slug):
        s = get_object_or_404(Scenario.objects.prefetch_related("tasks"), slug=slug)
        return Response({
            "slug": s.slug, "kind": s.kind, "title": s.title, "summary": s.summary, "brief_md": s.brief_md,
            "difficulty": s.difficulty,
            "tasks": [{"id": t.id, "title": t.title, "prompt": t.prompt, "data": t.data, "fields": t.fields}
                      for t in s.tasks.all()],
        })


class SubmitSerializer(serializers.Serializer):
    answers = serializers.DictField(child=serializers.DictField(child=serializers.JSONField()))

    def validate_answers(self, value):
        for task in value.values():
            for v in task.values():
                if isinstance(v, str) and len(v) > 4000:
                    raise serializers.ValidationError("An answer is too long (4000 characters max).")
        return value


class SubmitView(APIView):
    def post(self, request, slug):
        s = get_object_or_404(Scenario.objects.prefetch_related("tasks"), slug=slug)
        ser = SubmitSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response(grade_submission(request.user, s, ser.validated_data["answers"]))


class SubmissionListView(APIView):
    def get(self, request):
        qs = Submission.objects.filter(user=request.user).select_related("scenario")[:100]
        return Response([{"id": x.id, "scenario": x.scenario.slug, "title": x.scenario.title, "kind": x.scenario.kind,
                          "score": x.score, "max_score": x.max_score, "created_at": x.created_at} for x in qs])
