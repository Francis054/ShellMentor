from rest_framework import serializers

from learning.models import Lesson, Question, Track


class QuestionPublicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = ["id", "kind", "prompt", "choices"]


class TrackSerializer(serializers.ModelSerializer):
    lesson_count = serializers.IntegerField(read_only=True)
    completed_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Track
        fields = ["slug", "module", "title", "summary", "lesson_count", "completed_count"]


class LessonSerializer(serializers.ModelSerializer):
    track = serializers.CharField(source="track.slug")
    module = serializers.CharField(source="track.module")
    quiz = QuestionPublicSerializer(source="questions", many=True)
    completed = serializers.SerializerMethodField()
    best_score = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = ["slug", "track", "module", "title", "minutes", "objectives", "body_md", "try_it", "quiz",
                  "completed", "best_score"]

    def _prog(self, obj):
        return obj.progress.filter(user=self.context["request"].user).first()

    def get_completed(self, obj):
        p = self._prog(obj)
        return bool(p and p.completed_at)

    def get_best_score(self, obj):
        p = self._prog(obj)
        return round(p.best_pct, 1) if p else None
