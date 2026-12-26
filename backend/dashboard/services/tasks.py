from datetime import date, datetime

from accounts.google_oauth import TASKS_SCOPE
from dashboard.models import TaskPriority

from .google import GoogleClient

TASKS_URL = "https://tasks.googleapis.com/tasks/v1"
SOON_DAYS = 3
ORDER = {"high": 0, "medium": 1, "low": 2}


def pending_tasks(account, tz):
    client = GoogleClient(account, TASKS_SCOPE)
    today = datetime.now(tz).date()
    chosen = dict(
        TaskPriority.objects.filter(user=account.user).values_list("task_id", "level")
    )
    tasks = [
        _to_task(task, task_list["title"], chosen, today)
        for task_list in client.list(f"{TASKS_URL}/users/@me/lists")
        for task in client.list(
            f"{TASKS_URL}/lists/{task_list['id']}/tasks", showCompleted="false", maxResults=100
        )
        if task.get("title", "").strip()
    ]
    return sorted(tasks, key=lambda t: (ORDER[t["priority"]], t["due"] or "9999", t["title"]))


def suggest_priority(due, today):
    if due is None:
        return "low"
    days_left = (due - today).days
    if days_left <= 0:
        return "high"
    return "medium" if days_left <= SOON_DAYS else "low"


def _to_task(task, list_name, chosen, today):
    # Google sends midnight UTC but means a plain date, so it must not be converted.
    due = date.fromisoformat(task["due"][:10]) if task.get("due") else None
    return {
        "id": task["id"],
        "title": task["title"],
        "list": list_name,
        "due": due.isoformat() if due else None,
        "overdue": due is not None and due < today,
        "priority": chosen.get(task["id"]) or suggest_priority(due, today),
        "priority_chosen": task["id"] in chosen,
        "link": task.get("webViewLink", ""),
    }
