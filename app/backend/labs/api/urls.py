from django.urls import path

from . import views

urlpatterns = [
    path("templates/", views.TemplateListView.as_view()),
    path("adapters/", views.AdapterListView.as_view()),
    path("instances/", views.InstanceListView.as_view()),
    path("instances/current/", views.CurrentInstanceView.as_view()),
    path("instances/<int:pk>/", views.InstanceDetailView.as_view()),
    path("instances/<int:pk>/runs/", views.RunListView.as_view()),
    path("instances/<int:pk>/findings/", views.FindingListView.as_view()),
    path("runs/<int:pk>/", views.RunDetailView.as_view()),
    path("runs/<int:pk>/approve/", views.ApproveView.as_view()),
    path("runs/<int:pk>/explain/", views.ExplainView.as_view()),
    path("runs/<int:pk>/explain/prompt/", views.ExplainPromptView.as_view()),
    path("instances/<int:pk>/terminal/", views.TerminalTicketView.as_view()),
    path("instances/<int:pk>/coach/", views.CoachView.as_view()),
    path("instances/<int:pk>/coach/prompt/", views.CoachPromptView.as_view()),
    path("missions/", views.MissionListView.as_view()),
    path("missions/<slug:slug>/", views.MissionDetailView.as_view()),
    path("missions/<slug:slug>/start/", views.MissionStartView.as_view()),
    path("missions/<slug:slug>/check/", views.MissionCheckView.as_view()),
]
