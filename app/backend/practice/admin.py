from django.contrib import admin

from .models import Scenario, Submission, Task


class TaskInline(admin.StackedInline):
    model = Task
    extra = 0


@admin.register(Scenario)
class ScenarioAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "difficulty"]
    inlines = [TaskInline]


admin.site.register(Submission)
