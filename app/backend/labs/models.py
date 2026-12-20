from django.conf import settings
from django.db import models


class LabInstance(models.Model):
    class Status(models.TextChoices):
        STARTING = "starting"
        RUNNING = "running"
        STOPPED = "stopped"
        FAILED = "failed"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="labs")
    template = models.CharField(max_length=32)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.STARTING)
    network = models.CharField(max_length=64, blank=True)
    subnet = models.CharField(max_length=64, blank=True)
    targets = models.JSONField(default=list)  # [{name, ip, port}]
    mission = models.CharField(max_length=100, blank=True)  # slug, when started from a mission
    workbench = models.CharField(max_length=100, blank=True)  # the learner's terminal container
    error = models.CharField(max_length=300, blank=True)
    expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @property
    def active(self) -> bool:
        return self.status in (self.Status.STARTING, self.Status.RUNNING)


class ToolRun(models.Model):
    class Status(models.TextChoices):
        NEEDS_APPROVAL = "needs_approval"
        QUEUED = "queued"
        RUNNING = "running"
        DONE = "done"
        FAILED = "failed"
        BLOCKED = "blocked"

    lab = models.ForeignKey(LabInstance, on_delete=models.CASCADE, related_name="runs")
    adapter = models.CharField(max_length=32)
    args = models.JSONField(default=dict)
    tier = models.CharField(max_length=16)
    status = models.CharField(max_length=20, choices=Status.choices)
    blocked_reason = models.CharField(max_length=300, blank=True)
    proposed_by = models.CharField(max_length=16, default="learner")  # learner | copilot
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                    related_name="+")
    approval_reason = models.TextField(blank=True)
    command = models.TextField(blank=True)
    output = models.TextField(blank=True)
    exit_code = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class Finding(models.Model):
    SEVERITIES = ["critical", "high", "medium", "low", "info"]
    lab = models.ForeignKey(LabInstance, on_delete=models.CASCADE, related_name="findings")
    run = models.ForeignKey(ToolRun, on_delete=models.CASCADE, related_name="findings")
    severity = models.CharField(max_length=10, choices=[(s, s) for s in SEVERITIES])
    title = models.CharField(max_length=300)
    detail = models.TextField(blank=True)
    cwe = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class Mission(models.Model):
    """A hands-on practice mission: the learner works in a real terminal on the
    lab's workbench and submits answers, which are checked against a key."""

    slug = models.SlugField(max_length=100, unique=True)
    module = models.CharField(max_length=16)
    title = models.CharField(max_length=200)
    level = models.CharField(max_length=16, default="beginner")
    lab = models.CharField(max_length=32, default="workbench")  # a labs.catalog template
    minutes = models.PositiveIntegerField(default=30)
    order = models.PositiveIntegerField(default=0)
    summary = models.TextField(blank=True)
    brief_md = models.TextField(blank=True)

    class Meta:
        ordering = ["module", "order", "slug"]

    def __str__(self):
        return self.title


class Objective(models.Model):
    mission = models.ForeignKey(Mission, on_delete=models.CASCADE, related_name="objectives")
    key = models.CharField(max_length=64)
    order = models.PositiveIntegerField(default=0)
    prompt = models.TextField()
    answers = models.JSONField(default=list, blank=True)  # accepted answers (normalised compare)
    answer_regex = models.CharField(max_length=300, blank=True)
    points = models.PositiveIntegerField(default=10)
    hint = models.TextField(blank=True)
    # Built-in Guide teaching (content/guide/README.md): never contains an answer.
    teach = models.TextField(blank=True)
    steps = models.JSONField(default=list, blank=True)  # [{"say": str, "run": str}]
    look_for = models.TextField(blank=True)

    class Meta:
        ordering = ["order"]
        unique_together = [("mission", "key")]


class ObjectiveSolve(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="solves")
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name="solves")
    attempts = models.PositiveIntegerField(default=0)
    hints_used = models.PositiveIntegerField(default=0)  # how far the Guide's hints have gone
    solved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = [("user", "objective")]
