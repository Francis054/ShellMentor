from django.urls import path

from . import views

urlpatterns = [
    path("tracks/", views.TrackListView.as_view()),
    path("tracks/<slug:slug>/", views.TrackDetailView.as_view()),
    path("lessons/<slug:slug>/", views.LessonView.as_view()),
    path("lessons/<slug:slug>/quiz/", views.QuizView.as_view()),
    path("progress/", views.ProgressView.as_view()),
    path("class/", views.ClassView.as_view()),
    path("placement/", views.PlacementView.as_view()),
    path("placement/prompt/", views.PlacementPromptView.as_view()),
    path("placement/result/", views.PlacementResultView.as_view()),
    path("plan/prompt/", views.PlanPromptView.as_view()),
    path("plan/guide/", views.PlanGuideView.as_view()),
    path("plan/write/", views.PlanWriteView.as_view()),
    path("placement/mark/", views.PlacementMarkView.as_view()),
    path("placement/guide/", views.PlacementGuideView.as_view()),
]
