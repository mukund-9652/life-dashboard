from datetime import datetime, time, timedelta

from accounts.google_oauth import CALENDAR_SCOPE

from .google import GoogleClient

EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events"


def todays_events(account, tz):
    today = datetime.now(tz).date()
    events = GoogleClient(account, CALENDAR_SCOPE).list(
        EVENTS_URL,
        timeMin=datetime.combine(today, time.min, tz).isoformat(),
        timeMax=datetime.combine(today + timedelta(days=1), time.min, tz).isoformat(),
        singleEvents="true",
        orderBy="startTime",
        eventTypes=["default", "focusTime", "outOfOffice", "fromGmail", "birthday"],
    )
    return [_to_event(event) for event in events if not _declined(event)]


def _declined(event):
    return any(
        guest.get("self") and guest.get("responseStatus") == "declined"
        for guest in event.get("attendees", [])
    )


def _to_event(event):
    all_day = "date" in event["start"]
    key = "date" if all_day else "dateTime"
    return {
        "id": event["id"],
        "title": event.get("summary", "(No title)"),
        "start": event["start"][key],
        "end": event["end"][key],
        "all_day": all_day,
        "location": event.get("location", ""),
        "link": event.get("htmlLink", ""),
        "meet_link": event.get("hangoutLink", ""),
    }
