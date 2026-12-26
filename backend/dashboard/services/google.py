"""Authorized, read-only access to Google's APIs for one user."""

import logging

import requests

from accounts import google_oauth
from config.exceptions import GoogleReconnectRequired, UpstreamUnavailable

logger = logging.getLogger(__name__)
MAX_PAGES = 5


class GoogleClient:
    def __init__(self, account, scope):
        if not account.has_scope(scope):
            raise GoogleReconnectRequired
        self._token = _fresh_access_token(account)

    def get(self, url, **params):
        try:
            response = requests.get(
                url,
                params=params,
                headers={"Authorization": f"Bearer {self._token}"},
                timeout=google_oauth.TIMEOUT,
            )
        except requests.RequestException as error:
            logger.warning("Google request failed: %s", type(error).__name__)
            raise UpstreamUnavailable from error
        if response.ok:
            return response.json()
        # Logs Google's error text only, which names the cause (such as an API not enabled).
        logger.warning("Google returned %s: %s", response.status_code, _error_message(response))
        if response.status_code == 401:
            raise GoogleReconnectRequired
        raise UpstreamUnavailable

    def list(self, url, **params):
        items = []
        for _ in range(MAX_PAGES):
            page = self.get(url, **params)
            items += page.get("items", [])
            if not (token := page.get("nextPageToken")):
                break
            params["pageToken"] = token
        return items


def _error_message(response):
    try:
        return response.json()["error"]["message"]
    except (ValueError, KeyError, TypeError):
        return "no details"


def _fresh_access_token(account):
    if account.has_fresh_access_token:
        return account.access_token
    if not account.encrypted_refresh_token:
        raise GoogleReconnectRequired
    try:
        account.store_tokens(google_oauth.refresh(account.refresh_token))
    except google_oauth.OAuthError as error:
        logger.warning("Google token refresh refused: %s", error.code)
        if error.code != "invalid_grant":
            raise UpstreamUnavailable from error
        account.clear_tokens()
        account.save()
        raise GoogleReconnectRequired from error
    except (requests.RequestException, ValueError) as error:
        raise UpstreamUnavailable from error
    account.save()
    return account.access_token
