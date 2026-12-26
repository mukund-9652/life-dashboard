# Life Dashboard

A morning briefing on one page: today's Google Calendar events, unread Gmail, open Google Tasks and the weather.

**Live:** https://mukund-life-dashboard.onrender.com (sign-in is limited to invited test users while the app is
unverified by Google, and the first visit can take a minute while the free server wakes up)

- **Sign in with Google**, with read-only access to your calendar, mail and tasks
- **Calendar** in your own time zone, showing what is on now and what is next
- **Inbox** summary with important messages first
- **Tasks** grouped by priority, suggested from the due date or set by you
- **Weather** for any city, from [Open-Meteo](https://open-meteo.com/)
- A sky that follows the time of day, and light and dark themes

**Built with** Django REST Framework, Angular, PostgreSQL and Render.

## Run it locally

You need Python 3.12 or newer, Node 24.15 or newer, and a Google OAuth client ([how to create one](docs/PLAN.md#google-cloud-setup)).

```sh
cd backend
python -m venv .venv
.venv/Scripts/activate            # macOS and Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env              # then fill it in
python manage.py migrate
python manage.py runserver
```

```sh
cd frontend
npm install
npm start
```

Open http://localhost:4200. Use `localhost`, not `127.0.0.1`, because it has to match the address registered with Google.

Tests: `python manage.py test` in `backend`, `npm test` in `frontend`.

## Privacy

Emails, events and tasks are fetched from Google when the page loads and are never stored. The database holds the
Google profile, encrypted access tokens, the chosen city and any priorities set by hand. Email bodies are never requested.
**Disconnect Google**, at the bottom of the dashboard, ends the access and deletes all of it.
