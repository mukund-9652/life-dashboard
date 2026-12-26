from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from email.utils import parseaddr
from html import unescape
from urllib.parse import quote

from accounts.google_oauth import GMAIL_SCOPE

from .google import GoogleClient

GMAIL_URL = "https://gmail.googleapis.com/gmail/v1/users/me"
MAX_EMAILS = 8


def unread_summary(account):
    client = GoogleClient(account, GMAIL_SCOPE)
    inbox = client.get(f"{GMAIL_URL}/labels/INBOX")

    ids = _search(client, "in:inbox is:unread is:important", MAX_EMAILS)
    if len(ids) < MAX_EMAILS:
        ids += _search(client, "in:inbox is:unread -is:important", MAX_EMAILS - len(ids))

    with ThreadPoolExecutor(max_workers=4) as pool:
        messages = list(pool.map(lambda id_: _fetch(client, id_), ids))
    return {
        "unread_count": inbox.get("messagesUnread", 0),
        "emails": [_to_email(message, account.user.email) for message in messages],
    }


def _search(client, query, limit):
    page = client.get(f"{GMAIL_URL}/messages", q=query, maxResults=limit)
    return [message["id"] for message in page.get("messages", [])]


def _fetch(client, message_id):
    # "metadata" leaves the email body out: the dashboard never needs it.
    return client.get(
        f"{GMAIL_URL}/messages/{message_id}",
        format="metadata",
        metadataHeaders=["From", "Subject"],
    )


def _to_email(message, address):
    headers = {h["name"].lower(): h["value"] for h in message["payload"].get("headers", [])}
    sender_name, sender_address = parseaddr(headers.get("from", ""))
    received = datetime.fromtimestamp(int(message["internalDate"]) / 1000, UTC)
    return {
        "id": message["id"],
        "sender": sender_name or sender_address or "Unknown sender",
        "subject": headers.get("subject") or "(No subject)",
        "snippet": unescape(message.get("snippet", "")),
        "received_at": received.isoformat(),
        "important": "IMPORTANT" in message.get("labelIds", []),
        "link": f"https://mail.google.com/mail/?authuser={quote(address)}#all/{message['threadId']}",
    }
