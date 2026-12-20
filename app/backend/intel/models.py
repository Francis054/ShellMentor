from django.db import models


class FeedSource(models.Model):
    class Kind(models.TextChoices):
        KEV = "kev", "CISA Known Exploited Vulnerabilities"
        CVE = "cve", "NVD CVE"
        NEWS = "news", "Security news (RSS)"
        ADVISORY = "advisory", "Advisories (RSS)"

    name = models.CharField(max_length=120, unique=True)
    kind = models.CharField(max_length=16, choices=Kind.choices)
    url = models.URLField(max_length=500)
    enabled = models.BooleanField(default=True)
    last_fetched_at = models.DateTimeField(null=True, blank=True)
    last_error = models.CharField(max_length=300, blank=True)

    def __str__(self):
        return self.name


class FeedItem(models.Model):
    source = models.ForeignKey(FeedSource, on_delete=models.CASCADE, related_name="items")
    guid = models.CharField(max_length=500)
    kind = models.CharField(max_length=16, choices=FeedSource.Kind.choices)
    title = models.CharField(max_length=500)
    url = models.URLField(max_length=1000, blank=True)
    summary = models.TextField(blank=True)
    published_at = models.DateTimeField(db_index=True)
    cve_id = models.CharField(max_length=32, blank=True, db_index=True)
    vendor = models.CharField(max_length=120, blank=True)
    severity = models.CharField(max_length=16, blank=True)
    tags = models.JSONField(default=list)

    class Meta:
        ordering = ["-published_at"]
        unique_together = [("source", "guid")]


class Digest(models.Model):
    date = models.DateField(unique=True)
    body_md = models.TextField()
    radar = models.JSONField(default=dict)
    model = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date"]
