from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.api.urls")),
    path("api/llm/", include("llm.api.urls")),
    path("api/tutor/", include("tutor.api.urls")),
    path("api/learning/", include("learning.api.urls")),
    path("api/practice/", include("practice.api.urls")),
    path("api/intel/", include("intel.api.urls")),
    path("api/labs/", include("labs.api.urls")),
]

if "drf_yasg" in settings.INSTALLED_APPS:
    from drf_yasg import openapi
    from drf_yasg.views import get_schema_view
    from rest_framework import permissions

    schema_view = get_schema_view(
        openapi.Info(title="ShellMentor API", default_version="v1"),
        public=True,
        permission_classes=[permissions.AllowAny],
    )
    urlpatterns.append(path("__docs__/", schema_view.with_ui("swagger", cache_timeout=0)))
