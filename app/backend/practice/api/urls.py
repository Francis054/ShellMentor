from django.urls import path

from . import views

urlpatterns = [
    path("scenarios/", views.ScenarioListView.as_view()),
    path("scenarios/<slug:slug>/", views.ScenarioDetailView.as_view()),
    path("scenarios/<slug:slug>/submit/", views.SubmitView.as_view()),
    path("submissions/", views.SubmissionListView.as_view()),
]
