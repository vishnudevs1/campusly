# Google Calendar OAuth verification

Campusly keeps Google Calendar sync behind `GOOGLE_CALENDAR_SYNC` (default off). ICS subscribe and `.ics` download stay the primary path until verification is approved.

Use the live preview or production origin as `APP_ORIGIN`. After publish, set:

- Preview privacy: `{APP_ORIGIN}/privacy`
- Preview terms: `{APP_ORIGIN}/terms`
- Production privacy: `{APP_ORIGIN}/privacy`
- Production terms: `{APP_ORIGIN}/terms`

Local preview while developing:

- `http://127.0.0.1:3000/privacy`
- `http://127.0.0.1:3000/terms`

The home page, `/privacy`, and `/terms` must stay publicly readable without sign-in. The privacy page already describes Calendar access, Limited Use, encrypted refresh tokens, and disconnect.

## Scopes

Request the narrowest scope that can create a Campusly calendar:

1. `https://www.googleapis.com/auth/calendar.app.created`
2. Fallback only if that scope cannot create the calendar: `https://www.googleapis.com/auth/calendar.events`

Do not request full `https://www.googleapis.com/auth/calendar`.

## Exact Google Cloud Console steps

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in with the owner account.
2. Click the project picker → **New project**. Name it `Campusly` (or select the existing Campusly project).
3. Open **APIs & Services → Library**. Search **Google Calendar API**. Open it and click **Enable**.
4. Open **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding**).
5. Choose **External** user type, then **Create**.
6. Fill branding:
   - App name: `Campusly`
   - User support email: the owner support address
   - App logo: Campusly mark
   - Application home page: `{APP_ORIGIN}/`
   - Application privacy policy: `{APP_ORIGIN}/privacy`
   - Application terms of service: `{APP_ORIGIN}/terms`
   - Authorized domains: the preview/production host without `https://`
   - Developer contact email: the owner address
7. Click **Save and continue**.
8. Open **Data Access** (scopes). Click **Add or remove scopes**. Add:
   - `https://www.googleapis.com/auth/calendar.app.created`
   - `https://www.googleapis.com/auth/calendar.events` only if the fallback is required
9. Click **Update**, then **Save and continue**.
10. While the app is in Testing, add the Google accounts that will try Connect. Click **Save and continue**, then **Back to dashboard**.
11. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**.
12. Application type: **Web application**. Name: `Campusly web`.
13. Authorized JavaScript origins: `{APP_ORIGIN}`
14. Authorized redirect URIs: `{APP_ORIGIN}/api/google-calendar/callback`
15. Click **Create**. Copy the client ID and client secret into the host secrets `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`. Set `APP_URL={APP_ORIGIN}`.
16. Verify domain ownership in [Google Search Console](https://search.google.com/search-console) with a Google account that is Owner or Editor on the Cloud project.
17. On the Branding page, click **Verify branding**. When status is **Ready to publish**, click **Publish branding** within 7 days.
18. Open **Audience** and click **Publish app** to move from Testing to Production.
19. Open the [OAuth Verification Center](https://console.cloud.google.com/auth/verification). Click **Prepare for verification**.
20. Confirm the consent-screen details, then **Save and continue**.
21. Scope justification (paste, then edit if the fallback scope is unused):

    Campusly writes a student's own reminders, RSVP'd VGU events, and pinned deadlines onto a calendar Campusly creates in that student's Google account. `calendar.app.created` is the narrowest scope that can create that calendar and write those events. Campusly does not read the student's other calendars. `calendar.events` is requested only if `calendar.app.created` cannot create the calendar.

22. Record an unlisted YouTube demo that shows, in English:
    - Sign-in to Campusly
    - Settings or My week → Connect Google Calendar
    - The Google consent screen with app name Campusly and the client ID in the address bar
    - A reminder appearing on the Campusly calendar
    - Disconnect, which revokes the token
23. Paste the video link, any extra docs links (`{APP_ORIGIN}/privacy`, `{APP_ORIGIN}/terms`), then click **Submit for verification**.
24. Watch the support and developer emails. Answer any Trust & Safety follow-up in the Verification Center.
25. After approval, set `GOOGLE_CALENDAR_SYNC=1` on the host. Leave it unset or `0` until then.

## Host env

```
GOOGLE_CALENDAR_SYNC=0
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
APP_URL={APP_ORIGIN}
CALENDAR_TOKEN_KEY=
```

`CALENDAR_TOKEN_KEY` encrypts refresh tokens at rest. Generate a long random string. Do not commit it.
