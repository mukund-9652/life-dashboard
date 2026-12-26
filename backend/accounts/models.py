from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from .crypto import decrypt, encrypt


class GoogleAccount(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="google"
    )
    sub = models.CharField(max_length=255, unique=True)
    picture = models.URLField(max_length=500, blank=True)
    scopes = models.TextField(blank=True)
    encrypted_access_token = models.TextField(blank=True)
    encrypted_refresh_token = models.TextField(blank=True)
    access_token_expires_at = models.DateTimeField(null=True)

    @property
    def access_token(self):
        return decrypt(self.encrypted_access_token)

    @property
    def refresh_token(self):
        return decrypt(self.encrypted_refresh_token)

    @property
    def has_fresh_access_token(self):
        return bool(
            self.encrypted_access_token
            and self.access_token_expires_at
            and self.access_token_expires_at > timezone.now() + timedelta(minutes=1)
        )

    def store_tokens(self, token_response):
        self.encrypted_access_token = encrypt(token_response["access_token"])
        self.access_token_expires_at = timezone.now() + timedelta(
            seconds=token_response["expires_in"]
        )
        # Google leaves these out of most refresh responses.
        if refresh_token := token_response.get("refresh_token"):
            self.encrypted_refresh_token = encrypt(refresh_token)
        if scopes := token_response.get("scope"):
            self.scopes = scopes

    def clear_tokens(self):
        self.encrypted_access_token = ""
        self.encrypted_refresh_token = ""
        self.access_token_expires_at = None

    def has_scope(self, scope):
        return scope in self.scopes.split()
