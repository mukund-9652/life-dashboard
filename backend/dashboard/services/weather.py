"""Weather from Open-Meteo, which needs no API key."""

import logging

import requests
from django.core.cache import cache

from config.exceptions import UpstreamUnavailable

logger = logging.getLogger(__name__)
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_SECONDS = 600


def find_city(name):
    """Returns the best match as model fields, or None."""
    results = _get(GEOCODING_URL, name=name, count=1).get("results")
    if not results:
        return None
    place = results[0]
    return {
        "name": ", ".join(filter(None, [place["name"], place.get("country")])),
        "latitude": place["latitude"],
        "longitude": place["longitude"],
    }


def current_weather(location):
    key = f"weather:{location.latitude}:{location.longitude}"
    if (weather := cache.get(key)) is None:
        weather = _fetch(location)
        cache.set(key, weather, CACHE_SECONDS)
    return {"location": location.name, **weather}


def _fetch(location):
    data = _get(
        FORECAST_URL,
        latitude=location.latitude,
        longitude=location.longitude,
        current="temperature_2m,apparent_temperature,weather_code,is_day",
        daily="temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone="auto",
        forecast_days=1,
    )
    current, daily = data["current"], data["daily"]
    return {
        "temperature": current["temperature_2m"],
        "feels_like": current["apparent_temperature"],
        "code": current["weather_code"],
        "is_day": bool(current["is_day"]),
        "high": daily["temperature_2m_max"][0],
        "low": daily["temperature_2m_min"][0],
        "rain_chance": daily["precipitation_probability_max"][0],
    }


def _get(url, **params):
    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        return response.json()
    except (requests.RequestException, ValueError) as error:
        logger.warning("Open-Meteo request failed: %s", type(error).__name__)
        raise UpstreamUnavailable from error
