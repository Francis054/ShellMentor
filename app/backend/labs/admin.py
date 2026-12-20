from django.contrib import admin

from .models import Finding, LabInstance, ToolRun


@admin.register(LabInstance)
class LabAdmin(admin.ModelAdmin):
    list_display = ["id", "user", "template", "status", "created_at", "expires_at"]
    list_filter = ["status", "template"]


@admin.register(ToolRun)
class RunAdmin(admin.ModelAdmin):
    list_display = ["id", "lab", "adapter", "tier", "status", "proposed_by", "created_at"]
    list_filter = ["status", "adapter", "tier"]


admin.site.register(Finding)
