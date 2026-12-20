from django.urls import path

from . import views

urlpatterns = [
    path("sessions/", views.SessionListView.as_view()),
    path("sessions/<int:pk>/", views.SessionDetailView.as_view()),
    path("sessions/<int:pk>/ask/", views.AskView.as_view()),
    path("sessions/<int:pk>/prepare/", views.PrepareView.as_view()),
    path("sessions/<int:pk>/reply/", views.ReplyView.as_view()),
]
