from django.urls import path

from . import views

urlpatterns = [
    path("status/", views.StatusView.as_view()),
    path("settings/", views.SettingsView.as_view()),
    path("pull/", views.PullView.as_view()),
    path("test/", views.TestView.as_view()),
]
