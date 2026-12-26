from datetime import UTC, date, datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

import responses
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone

from accounts import google_oauth
from accounts.models import GoogleAccount
from dashboard.models import TaskPriority
from dashboard.services import calendar, gmail, tasks, weather


def make_account(name="ana", scopes=google_oauth.SCOPES, expires_in=3600):
    user = get_user_model().objects.create(username=name, email=f"{name}@example.com")
    account = GoogleAccount(user=user, sub=name)
    account.store_tokens(
        {
            "access_token": "access-1",
            "refresh_token": "refresh-1",
            "expires_in": expires_in,
            "scope": " ".join(scopes),
        }
    )
    account.save()
    return account


class DashboardTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.account = make_account()
        self.client.force_login(self.account.user)


class AccessTests(DashboardTestCase):
    def test_every_widget_needs_sign_in(self):
        self.client.logout()
        for path in ("calendar?tz=UTC", "emails", "tasks?tz=UTC", "weather"):
            response = self.client.get(f"/api/{path}")
            self.assertEqual(response.status_code, 403, path)
            self.assertEqual(response.json()["code"], "not_authenticated")

    def test_responses_are_never_cached(self):
        self.assertIn("no-store", self.client.get("/api/weather")["Cache-Control"])

    def test_each_account_has_its_own_request_limit(self):
        codes = [self.client.get("/api/weather").status_code for _ in range(61)]
        self.assertEqual((codes[59], codes[60]), (200, 429))
        self.client.force_login(make_account("bo").user)
        self.assertEqual(self.client.get("/api/weather").status_code, 200)
        self.client.logout()
        codes = {self.client.get("/api/auth/me").status_code for _ in range(61)}
        self.assertEqual(codes, {200})

    def test_extremely_nested_json_is_a_bad_request(self):
        response = self.client.put("/api/weather", "[" * 100_000, content_type="application/json")
        self.assertEqual(response.status_code, 400)

    def test_scope_the_user_unticked_asks_to_reconnect(self):
        self.account.scopes = google_oauth.TASKS_SCOPE
        self.account.save()
        self.assertEqual(self.client.get("/api/emails").json()["code"], "google_reconnect")

    @responses.activate
    def test_expired_token_is_refreshed_and_saved(self):
        self.account.access_token_expires_at = timezone.now()
        self.account.save()
        responses.post(
            google_oauth.TOKEN_URL, json={"access_token": "access-2", "expires_in": 3600}
        )
        events = responses.get(calendar.EVENTS_URL, json={})
        self.assertEqual(self.client.get("/api/calendar?tz=UTC").status_code, 200)
        self.assertEqual(events.calls[0].request.headers["Authorization"], "Bearer access-2")
        self.account.refresh_from_db()
        self.assertEqual(self.account.access_token, "access-2")
        self.assertEqual(self.account.refresh_token, "refresh-1")

    @responses.activate
    def test_revoked_access_asks_to_reconnect(self):
        self.account.access_token_expires_at = timezone.now()
        self.account.save()
        responses.post(google_oauth.TOKEN_URL, json={"error": "invalid_grant"}, status=400)
        response = self.client.get("/api/calendar?tz=UTC")
        self.assertEqual(response.json()["code"], "google_reconnect")
        self.account.refresh_from_db()
        self.assertEqual(self.account.encrypted_refresh_token, "")

    @responses.activate
    def test_google_failure_is_reported_as_unavailable(self):
        responses.get(calendar.EVENTS_URL, status=403, json={"error": {"message": "API off"}})
        response = self.client.get("/api/calendar?tz=UTC")
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["code"], "upstream_unavailable")


class CalendarTests(DashboardTestCase):
    @responses.activate
    def test_today_follows_the_users_time_zone(self):
        call = responses.get(calendar.EVENTS_URL, json={})
        with patch.object(calendar, "datetime", wraps=datetime) as clock:
            clock.now.side_effect = lambda tz: datetime(2026, 1, 1, 20, tzinfo=UTC).astimezone(tz)
            self.client.get("/api/calendar?tz=Asia/Kolkata")
        params = call.calls[0].request.params
        self.assertEqual(params["timeMin"], "2026-01-02T00:00:00+05:30")
        self.assertEqual(params["timeMax"], "2026-01-03T00:00:00+05:30")

    @responses.activate
    def test_hides_declined_events_and_reads_all_day_ones(self):
        responses.get(
            calendar.EVENTS_URL,
            json={
                "items": [
                    {"id": "1", "start": {"date": "2026-01-01"}, "end": {"date": "2026-01-02"}},
                    {
                        "id": "2",
                        "start": {"dateTime": "2026-01-01T10:00:00Z"},
                        "end": {"dateTime": "2026-01-01T11:00:00Z"},
                        "attendees": [{"self": True, "responseStatus": "declined"}],
                    },
                ]
            },
        )
        events = self.client.get("/api/calendar?tz=UTC").json()["events"]
        self.assertEqual([e["id"] for e in events], ["1"])
        self.assertTrue(events[0]["all_day"])
        self.assertEqual(events[0]["title"], "(No title)")

    def test_bad_time_zone_is_refused(self):
        for tz in ("Mars/Base", "../../etc/passwd", ""):
            response = self.client.get("/api/calendar", {"tz": tz})
            self.assertEqual(response.status_code, 400, tz)


class EmailTests(DashboardTestCase):
    @responses.activate
    def test_important_emails_come_first_without_bodies(self):
        responses.get(f"{gmail.GMAIL_URL}/labels/INBOX", json={"messagesUnread": 42})
        responses.get(f"{gmail.GMAIL_URL}/messages", json={"messages": [{"id": "a"}]})
        responses.get(f"{gmail.GMAIL_URL}/messages", json={"messages": [{"id": "b"}]})
        for id_, labels in (("a", ["IMPORTANT"]), ("b", [])):
            responses.get(
                f"{gmail.GMAIL_URL}/messages/{id_}",
                json={
                    "id": id_,
                    "threadId": f"t-{id_}",
                    "internalDate": "1767225600000",
                    "labelIds": labels,
                    "snippet": "It&#39;s ready",
                    "payload": {"headers": [{"name": "From", "value": '"Bo Lee" <bo@x.com>'}]},
                },
            )
        data = self.client.get("/api/emails").json()
        self.assertEqual(data["unread_count"], 42)
        self.assertEqual([(e["id"], e["important"]) for e in data["emails"]], [("a", True), ("b", False)])
        email = data["emails"][0]
        self.assertEqual(email["sender"], "Bo Lee")
        self.assertEqual(email["snippet"], "It's ready")
        self.assertEqual(email["subject"], "(No subject)")
        self.assertEqual(email["received_at"], "2026-01-01T00:00:00+00:00")
        self.assertIn("format=metadata", responses.calls[-1].request.url)


class TaskTests(DashboardTestCase):
    def add_tasks(self):
        today = timezone.now().date()
        responses.get(
            f"{tasks.TASKS_URL}/users/@me/lists", json={"items": [{"id": "L", "title": "Home"}]}
        )
        responses.get(
            f"{tasks.TASKS_URL}/lists/L/tasks",
            json={
                "items": [
                    {"id": "someday", "title": "Someday"},
                    {"id": "late", "title": "Late", "due": f"{today - timedelta(days=1)}T00:00:00.000Z"},
                    {"id": "blank", "title": ""},
                ]
            },
        )

    def get_tasks(self):
        return self.client.get("/api/tasks?tz=UTC").json()["tasks"]

    def test_priority_follows_the_due_date(self):
        today = date(2026, 1, 10)
        for days, expected in ((-1, "high"), (0, "high"), (1, "medium"), (3, "medium"), (4, "low")):
            self.assertEqual(tasks.suggest_priority(today + timedelta(days=days), today), expected)
        self.assertEqual(tasks.suggest_priority(None, today), "low")

    @responses.activate
    def test_chosen_priority_wins_and_can_be_cleared(self):
        self.add_tasks()
        self.assertEqual([t["id"] for t in self.get_tasks()], ["late", "someday"])

        def put(level):
            return self.client.put(
                "/api/tasks/late/priority", {"level": level}, content_type="application/json"
            ).status_code

        self.assertEqual(put("low"), 204)
        late = next(t for t in self.get_tasks() if t["id"] == "late")
        self.assertEqual((late["priority"], late["priority_chosen"]), ("low", True))
        self.assertEqual(put(None), 204)
        self.assertEqual(self.get_tasks()[0]["priority"], "high")
        self.assertEqual(put("urgent"), 400)

    def test_invalid_task_ids_are_refused(self):
        for task_id in ("x" * 256, "a%00b"):
            response = self.client.put(
                f"/api/tasks/{task_id}/priority", {"level": "low"}, content_type="application/json"
            )
            self.assertEqual(response.status_code, 400)

    @patch.object(TaskPriority, "MAX_PER_USER", 2)
    def test_only_the_newest_priorities_are_kept(self):
        other = TaskPriority.objects.create(user=make_account("bo").user, task_id="z", level="low")
        for task_id in ("a", "b", "c"):
            self.client.put(
                f"/api/tasks/{task_id}/priority", {"level": "low"}, content_type="application/json"
            )
        mine = TaskPriority.objects.filter(user=self.account.user)
        self.assertEqual(set(mine.values_list("task_id", flat=True)), {"b", "c"})
        self.assertTrue(TaskPriority.objects.filter(pk=other.pk).exists())

    @responses.activate
    def test_priorities_are_private_to_each_user(self):
        TaskPriority.objects.create(user=make_account("bo").user, task_id="late", level="low")
        self.add_tasks()
        self.assertEqual(self.get_tasks()[0]["priority"], "high")

    @responses.activate
    def test_due_date_does_not_shift_with_the_time_zone(self):
        self.add_tasks()
        tz = ZoneInfo("America/Los_Angeles")
        late = tasks.pending_tasks(self.account, tz)[0]
        self.assertEqual(late["due"], str(timezone.now().date() - timedelta(days=1)))


class WeatherTests(DashboardTestCase):
    @responses.activate
    def test_choosing_a_city_shows_and_remembers_its_weather(self):
        self.assertEqual(self.client.get("/api/weather").json(), {"weather": None})
        responses.get(
            weather.GEOCODING_URL,
            json={"results": [{"name": "Paris", "country": "France", "latitude": 1.5, "longitude": 2.5}]},
        )
        forecast = responses.get(
            weather.FORECAST_URL,
            json={
                "current": {
                    "temperature_2m": 9.5,
                    "apparent_temperature": 7,
                    "weather_code": 3,
                    "is_day": 1,
                },
                "daily": {
                    "temperature_2m_max": [12],
                    "temperature_2m_min": [4],
                    "precipitation_probability_max": [20],
                },
            },
        )
        saved = self.client.put("/api/weather", {"city": "paris"}, content_type="application/json")
        self.assertEqual(saved.json()["weather"]["location"], "Paris, France")
        self.assertEqual(self.client.get("/api/weather").json(), saved.json())
        self.assertEqual(forecast.call_count, 1)

    @responses.activate
    def test_unknown_city(self):
        responses.get(weather.GEOCODING_URL, json={})
        response = self.client.put("/api/weather", {"city": "zzzz"}, content_type="application/json")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["code"], "not_found")
