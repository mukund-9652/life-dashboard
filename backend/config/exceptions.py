from rest_framework.exceptions import APIException
from rest_framework.views import exception_handler as drf_exception_handler


class GoogleReconnectRequired(APIException):
    status_code = 403
    default_code = "google_reconnect"
    default_detail = "Google access has expired or was not granted. Sign in again to reconnect."


class UpstreamUnavailable(APIException):
    status_code = 502
    default_code = "upstream_unavailable"
    default_detail = "This service is not responding right now. Try again in a moment."


def exception_handler(exc, context):
    """Adds a machine-readable `code` so the frontend never has to match on message text."""
    response = drf_exception_handler(exc, context)
    if response is not None and isinstance(exc, APIException) and isinstance(exc.get_codes(), str):
        response.data = {"code": exc.get_codes(), "detail": exc.detail}
    return response
