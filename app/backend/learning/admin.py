from django.contrib import admin

from .models import Attempt, Lesson, LessonProgress, Question, Track


class QuestionInline(admin.TabularInline):
    model = Question
    extra = 0


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    list_display = ["title", "track", "order", "minutes"]
    list_filter = ["track__module"]
    inlines = [QuestionInline]


admin.site.register(Track)
admin.site.register(Attempt)
admin.site.register(LessonProgress)
