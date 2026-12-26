from django.http import JsonResponse
from django.urls import include, path

urlpatterns = [
    path("api/health", lambda request: JsonResponse({"status": "ok"})),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("dashboard.urls")),
]
