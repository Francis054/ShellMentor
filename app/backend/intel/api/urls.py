from django.urls import path

from . import views

urlpatterns = [
    path("items/", views.ItemListView.as_view()),
    path("digest/latest/", views.DigestLatestView.as_view()),
    path("refresh/", views.RefreshView.as_view()),
]
