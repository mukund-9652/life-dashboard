from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import responses
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from google.auth.exceptions import GoogleAuthError

from accounts import google_oauth
from accounts.models import GoogleAccount

CLAIMS = {"sub": "123", "email": "ana@example.com", "given_name": "Ana", "picture": "https://p/x"}
TOKENS = {
    "access_token": "access-1",
    "refresh_token": "refresh-1",
    "expires_in": 3600,
    "scope": "openid " + google_oauth.TASKS_SCOPE,
    "id_token": "signed",
}


class SignInTests(TestCase):
    def start(self):
        response = self.client.get("/api/auth/login")
        return {k: v[0] for k, v in parse_qs(urlparse(response["Location"]).query).items()}

    def finish(self, state, nonce, **verify):
        verify = verify or {"return_value": {**CLAIMS, "nonce": nonce}}
        with patch.object(google_oauth.id_token, "verify_oauth2_token", **verify):
            return self.client.get("/api/auth/callback", {"state": state, "code": "abc"})

    def test_login_asks_google_for_offline_access_with_pkce(self):
        query = self.start()
        self.assertEqual(query["access_type"], "offline")
        self.assertEqual(query["code_challenge_method"], "S256")
        self.assertEqual(query["redirect_uri"], "http://localhost:4200/api/auth/callback")

    @responses.activate
    def test_callback_signs_in_and_encrypts_tokens(self):
        responses.post(google_oauth.TOKEN_URL, json=TOKENS)
        query = self.start()
        response = self.finish(query["state"], query["nonce"])

        self.assertRedirects(response, "http://localhost:4200", fetch_redirect_response=False)
        user = self.client.get("/api/auth/me").json()["user"]
        self.assertEqual(user, {"name": "Ana", "email": "ana@example.com", "picture": "https://p/x"})
        account = GoogleAccount.objects.get()
        self.assertEqual(account.refresh_token, "refresh-1")
        self.assertNotIn("refresh-1", account.encrypted_refresh_token)

    @responses.activate
    def test_signing_in_twice_keeps_one_user(self):
        responses.post(google_oauth.TOKEN_URL, json=TOKENS)
        for _ in range(2):
            query = self.start()
            self.finish(query["state"], query["nonce"])
        self.assertEqual(get_user_model().objects.count(), 1)

    def assert_refused(self, response, outcome="failed"):
        self.assertTrue(response["Location"].endswith(f"/?login={outcome}"))
        self.assertIsNone(self.client.get("/api/auth/me").json()["user"])

    def test_forged_or_missing_state_is_refused(self):
        self.assert_refused(self.client.get("/api/auth/callback?state=x&code=abc"))
        self.start()
        self.assert_refused(self.client.get("/api/auth/callback?state=wrong&code=abc"))

    @responses.activate
    def test_wrong_nonce_is_refused(self):
        responses.post(google_oauth.TOKEN_URL, json=TOKENS)
        self.assert_refused(self.finish(self.start()["state"], "wrong"))

    @responses.activate
    def test_invalid_id_token_is_refused(self):
        responses.post(google_oauth.TOKEN_URL, json=TOKENS)
        self.assert_refused(self.finish(self.start()["state"], "", side_effect=GoogleAuthError("bad")))

    def test_cancelling_consent_returns_to_the_app(self):
        state = self.start()["state"]
        self.assert_refused(
            self.client.get("/api/auth/callback", {"state": state, "error": "access_denied"}),
            "cancelled",
        )

    def test_logout_needs_a_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        user = get_user_model().objects.create(username="1")
        GoogleAccount.objects.create(user=user, sub="1")
        client.force_login(user)
        self.assertEqual(client.post("/api/auth/logout").status_code, 403)
        client.get("/api/auth/me")
        token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/auth/logout", content_type="application/json", headers={"X-CSRFToken": token}
        )
        self.assertEqual(response.status_code, 204)
        self.assertIsNone(client.get("/api/auth/me").json()["user"])
