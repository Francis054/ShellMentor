from django.conf import settings
from django.db import models


class Scenario(models.Model):
    class Kind(models.TextChoices):
        SOC = "soc", "SOC triage"
        GRC = "grc", "GRC exercise"

    slug = models.SlugField(unique=True)
    kind = models.CharField(max_length=8, choices=Kind.choices)
    title = models.CharField(max_length=200)
    summary = models.TextField(blank=True)
    difficulty = models.CharField(max_length=16, default="beginner")
    brief_md = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["kind", "order", "slug"]


class Task(models.Model):
    scenario = models.ForeignKey(Scenario, on_delete=models.CASCADE, related_name="tasks")
    key = models.CharField(max_length=64)
    order = models.PositiveIntegerField(default=0)
    title = models.CharField(max_length=200)
    prompt = models.TextField()
    data = models.JSONField(default=dict)
    fields = models.JSONField(default=list)   # [{name,label,type,options?,min?,max?}]
    expected = models.JSONField(default=dict)  # {field: value | [accepted values]}
    rubric = models.TextField(blank=True)      # for "text" fields: what a good answer contains
    points = models.JSONField(default=dict)    # {field: points}

    class Meta:
        ordering = ["order"]
        unique_together = [("scenario", "key")]


class Submission(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="submissions")
    scenario = models.ForeignKey(Scenario, on_delete=models.CASCADE, related_name="submissions")
    answers = models.JSONField(default=dict)
    results = models.JSONField(default=list)
    score = models.FloatField()
    max_score = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
