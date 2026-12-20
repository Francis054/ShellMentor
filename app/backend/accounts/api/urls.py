from django.urls import path

from . import views
from .install import InstallView

urlpatterns = [
    path("csrf/", views.CsrfView.as_view()),
    path("install/", InstallView.as_view()),
    path("signup/", views.SignupView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("me/", views.MeView.as_view()),
    path("ai/", views.AiConfigView.as_view()),
    path("apikey/", views.ApiKeyView.as_view()),
    path("apikey/models/", views.ApiKeyModelsView.as_view()),
    path("apikey/test/", views.ApiKeyTestView.as_view()),
    path("setup/complete/", views.SetupCompleteView.as_view()),
    path("plan/", views.PlanView.as_view()),
]
