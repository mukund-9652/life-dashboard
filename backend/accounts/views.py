import logging
import secrets

import requests
from django.conf import settings
from django.contrib.auth import get_user_model, login, logout
from django.db import transaction
from django.shortcuts import redirect
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET
from google.auth.exceptions import GoogleAuthError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import google_oauth
from .models import GoogleAccount
from .serializers import UserSerializer

logger = logging.getLogger(__name__)
FLOW_KEY = "google_oauth_flow"


@require_GET
def login_view(request):
    url, request.session[FLOW_KEY] = google_oauth.start_flow()
    return redirect(url)


@require_GET
def callback_view(request):
    flow = request.session.pop(FLOW_KEY, None)
    state = request.GET.get("state", "")
    if not flow or not secrets.compare_digest(state.encode(), flow["state"].encode()):
        return _back_to_app("failed")
    if request.GET.get("error"):
        return _back_to_app("cancelled")
    try:
        tokens, claims = google_oauth.exchange_code(request.GET.get("code", ""), flow)
    except (google_oauth.OAuthError, GoogleAuthError, requests.RequestException, ValueError):
        logger.exception("Google sign-in failed")
        return _back_to_app("failed")

    login(request, _save_account(tokens, claims))
    return redirect(settings.FRONTEND_URL)


def _back_to_app(outcome):
    return redirect(f"{settings.FRONTEND_URL}/?login={outcome}")


@transaction.atomic
def _save_account(tokens, claims):
    # Keyed on `sub`: a Google account's email address can change.
    user, _ = get_user_model().objects.update_or_create(
        username=claims["sub"],
        defaults={
            "email": claims.get("email", ""),
            "first_name": claims.get("given_name", "")[:150],
        },
    )
    account = GoogleAccount.objects.filter(user=user).first() or GoogleAccount(
        user=user, sub=claims["sub"]
    )
    account.picture = claims.get("picture", "")
    account.store_tokens(tokens)
    account.save()
    return user


@method_decorator(ensure_csrf_cookie, name="dispatch")
class MeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        return Response(
            {"user": UserSerializer(user).data if user.is_authenticated else None}
        )


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=204)
