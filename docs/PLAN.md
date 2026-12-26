# Implementation plan

## How it fits together

```
Browser ── mukund-life-dashboard.onrender.com (Angular static site)
              └─ /api/* is rewritten to ── mukund-life-dashboard-api.onrender.com (Django)
                                               ├─ PostgreSQL
                                               ├─ Google: OAuth, Calendar, Gmail, Tasks
                                               └─ Open-Meteo
```

| Decision | Reason |
| --- | --- |
| The static site proxies `/api` | `onrender.com` subdomains count as separate sites, so a cookie from the API's own address would be third-party and blocked by browsers. The local dev server proxies the same way. |
| Session cookie, no tokens in the browser | Google tokens stay on the server, encrypted with a key kept outside the database. |
| One endpoint per section | Each loads and fails on its own. |
| Plain HTTP calls to Google | A few read-only calls do not need the large Google client library. |
| Open-Meteo for weather | Free for non-commercial use, with no key. |
| Priorities stored here | Google Tasks has no priority field. The due date suggests one (due or overdue is high, within 3 days is medium) and the user can override it. |

## Structure

```
backend/
  config/       settings, URLs, error format, no-store middleware
  accounts/     OAuth flow, GoogleAccount model, token encryption
  dashboard/    API views, TaskPriority and WeatherLocation models
    services/   google (client and token refresh), calendar, gmail, tasks, weather
frontend/src/app/
  core/         auth, briefing (all data), clock, dates, models
  dashboard/    page, sky, widget frame, and one component per section
render.yaml     both services and the database
```

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/auth/login`, `/callback` | Google sign-in with PKCE, state and nonce |
| `GET /api/auth/me` | Current user or null; sets the CSRF cookie |
| `POST /api/auth/logout` | End the session |
| `DELETE /api/auth/account` | Revoke Google access and delete the user's data |
| `GET /api/calendar?tz=` | Today's events in that time zone |
| `GET /api/emails` | Unread count and up to 8 messages |
| `GET /api/tasks?tz=` | Open tasks, sorted by priority |
| `PUT /api/tasks/<id>/priority` | `{"level": "high" \| "medium" \| "low" \| null}` |
| `GET`, `PUT /api/weather` | Current weather; set `{"city": "..."}` |

Errors look like `{"code", "detail"}`. `google_reconnect` means the user has to sign in with Google again. Each account can make 60 requests a minute.

## Google Cloud setup

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project.
2. Under **APIs & Services > Library**, enable **Google Calendar API**, **Gmail API** and **Google Tasks API**.
3. Under **Google Auth Platform**, set the app name and support email, and choose **External** as the audience.
4. Under **Data access**, add these scopes: `openid`, `userinfo.email`, `userinfo.profile`,
   `calendar.events.readonly`, `gmail.readonly` and `tasks.readonly`.
5. Under **Audience**, add your own Google address as a test user.
6. Under **Clients**, create a **Web application** client with these authorized redirect URIs:
   - `http://localhost:4200/api/auth/callback`
   - `https://mukund-life-dashboard.onrender.com/api/auth/callback`
7. Copy the client ID and secret into `backend/.env`. For production, enter them only in Render.

**Limits to know about.** While the app is in testing, only listed test users (100 at most) can sign in, and Google
access ends after 7 days, so the dashboard will ask them to reconnect. Opening it to everyone needs Google's
verification, which for Gmail includes a security assessment.

## Deploy to Render

1. Push the repository to GitHub.
2. In Render, choose **New > Blueprint** and select the repository. Enter the two Google values when asked.
3. Compare the addresses Render assigned with `render.yaml`. If they differ, update `FRONTEND_URL`, the `/api` rewrite
   and the redirect URI in Google.
4. Check that `https://<site>/api/health` returns `{"status": "ok"}`, then sign in, reload the page and set a city. This
   confirms that cookies and `PUT` requests pass through Render's rewrite, which its documentation does not spell out.

**Free plan limits.** The API sleeps after 15 minutes without traffic and takes about a minute to wake; the page says so
while it waits. A workspace can have one free PostgreSQL database, and it expires 30 days after creation. If the data is
lost, users only have to sign in, choose their city and set their priorities again.
