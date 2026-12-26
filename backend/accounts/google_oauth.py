"""Google's OAuth 2.0 authorization code flow, with PKCE, state and nonce."""

import base64
import hashlib
import secrets
from urllib.parse import urlencode

import requests
from django.conf import settings
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
TIMEOUT = 10

CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events.readonly"
GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
TASKS_SCOPE = "https://www.googleapis.com/auth/tasks.readonly"
SCOPES = ["openid", "email", "profile", CALENDAR_SCOPE, GMAIL_SCOPE, TASKS_SCOPE]


class OAuthError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def start_flow():
    """Returns the consent page URL and the secrets to keep until Google calls back."""
    flow = {
        "state": secrets.token_urlsafe(32),
        "nonce": secrets.token_urlsafe(32),
        "verifier": secrets.token_urlsafe(64),
    }
    challenge = base64.urlsafe_b64encode(hashlib.sha256(flow["verifier"].encode()).digest())
    query = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": " ".join(SCOPES),
            "state": flow["state"],
            "nonce": flow["nonce"],
            "code_challenge": challenge.rstrip(b"=").decode(),
            "code_challenge_method": "S256",
            # Google only sends a refresh token when consent is shown.
            "access_type": "offline",
            "prompt": "consent",
        }
    )
    return f"{AUTH_URL}?{query}", flow


def exchange_code(code, flow):
    """Returns (token response, verified identity claims)."""
    tokens = _token_request(
        grant_type="authorization_code",
        code=code,
        code_verifier=flow["verifier"],
        redirect_uri=settings.GOOGLE_REDIRECT_URI,
    )
    claims = id_token.verify_oauth2_token(
        tokens["id_token"], GoogleRequest(), settings.GOOGLE_CLIENT_ID, clock_skew_in_seconds=10
    )
    if not secrets.compare_digest(claims.get("nonce", ""), flow["nonce"]):
        raise OAuthError("invalid_nonce")
    return tokens, claims


def refresh(refresh_token):
    return _token_request(grant_type="refresh_token", refresh_token=refresh_token)


def revoke(refresh_token):
    """Ends the app's access. Google answers 400 when it has already ended."""
    response = requests.post(REVOKE_URL, data={"token": refresh_token}, timeout=TIMEOUT)
    if response.status_code != 400:
        response.raise_for_status()


def _token_request(**data):
    response = requests.post(
        TOKEN_URL,
        data={
            "client_id": settings.GOOGLE_CLIENT_ID,
            "client_secret": settings.GOOGLE_CLIENT_SECRET,
            **data,
        },
        timeout=TIMEOUT,
    )
    if response.status_code >= 500:
        response.raise_for_status()
    body = response.json()
    if not response.ok:
        raise OAuthError(body.get("error", "unknown_error"))
    return body
