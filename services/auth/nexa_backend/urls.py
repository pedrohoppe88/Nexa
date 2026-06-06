from django.urls import path, re_path
from nexa_backend.views import (
    health,
    login_view,
    register_view,
    refresh_view,
)

urlpatterns = [
    re_path(r"^api/health/?$", health),
    re_path(r"^api/auth/login/?$", login_view),
    re_path(r"^api/auth/register/?$", register_view),
    re_path(r"^api/auth/refresh/?$", refresh_view),
]
