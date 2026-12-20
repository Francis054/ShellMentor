from django.conf import settings
from django.db import models


class AuditEvent(models.Model):
    """Append-only record of security-relevant actions (logins, approvals, blocked
    tool runs). Never updated or deleted through the app."""

    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    action = models.CharField(max_length=64, db_index=True)
    detail = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.pk:
            raise ValueError("Audit events are append-only.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValueError("Audit events are append-only.")


def record(actor, action: str, detail: dict) -> AuditEvent:
    return AuditEvent.objects.create(actor=actor if getattr(actor, "pk", None) else None, action=action, detail=detail)
