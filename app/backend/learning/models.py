from django.conf import settings
from django.db import models

from common.modules import MODULE_CHOICES


class Track(models.Model):
    slug = models.SlugField(unique=True)
    module = models.CharField(max_length=16, choices=MODULE_CHOICES)
    title = models.CharField(max_length=200)
    summary = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "slug"]

    def __str__(self):
        return self.title


class Lesson(models.Model):
    track = models.ForeignKey(Track, on_delete=models.CASCADE, related_name="lessons")
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=200)
    order = models.PositiveIntegerField(default=0)
    minutes = models.PositiveIntegerField(default=15)
    objectives = models.JSONField(default=list)
    body_md = models.TextField()
    try_it = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["track__order", "order"]

    def __str__(self):
        return self.title


class Question(models.Model):
    class Kind(models.TextChoices):
        MCQ = "mcq", "Multiple choice"
        SHORT = "short", "Short answer"

    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="questions")
    key = models.CharField(max_length=64)
    order = models.PositiveIntegerField(default=0)
    kind = models.CharField(max_length=8, choices=Kind.choices)
    prompt = models.TextField()
    choices = models.JSONField(default=list, blank=True)
    answer = models.IntegerField(null=True, blank=True)  # mcq: index of the correct choice
    rubric = models.TextField(blank=True)  # short: what a good answer contains
    explanation = models.TextField(blank=True)
    points = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["order"]
        unique_together = [("lesson", "key")]


class Attempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="attempts")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="attempts")
    answers = models.JSONField(default=dict)
    results = models.JSONField(default=list)
    score = models.FloatField()
    max_score = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def pct(self) -> float:
        return 100 * self.score / self.max_score if self.max_score else 0


class LessonProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lesson_progress")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="progress")
    completed_at = models.DateTimeField(null=True, blank=True)
    best_pct = models.FloatField(default=0)

    class Meta:
        unique_together = [("user", "lesson")]


class Activity(models.Model):
    """One row per learner per active day — powers the streak."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activity_days")
    day = models.DateField()

    class Meta:
        unique_together = [("user", "day")]


def touch_activity(user) -> None:
    from django.utils import timezone

    Activity.objects.get_or_create(user=user, day=timezone.localdate())
