# Campusly

Working title lives in `src/brand.ts`. College sharing for notes, PYQs, snippets, news, events, and chat attached to those items.

## Run locally

```bash
npm install
npm run dev
```

Local data lives in `.pglite/`. Sign-in is a marked demo OTP (`482917`); no email is sent.

January is a friends-only pilot (`APP_STAGE=pilot`, the preview default). Sign-in still requires `@vgu.ac.in`, and the email must be on `PILOT_INVITE_EMAILS`, the admin allowlist in `/admin`, or a single-use expiring invite link. Other VGU emails see the private-beta waitlist. Campus launch is early February (`APP_STAGE=launch`).

## Secrets

- `ADMIN_EMAILS` — comma-separated VGU emails that become tenant admins.
- `ALLOWED_EMAIL_DOMAINS` — defaults to `vgu.ac.in`.
- `FACULTY_EMAIL_DOMAINS` — leave empty. Faculty is a request, allowlist, or admin approval.
- `APP_STAGE` — `pilot` for the preview, `launch` for campus opening.
- `PILOT_INVITE_EMAILS` — extra pilot allowlist emails.
- `GRIEVANCE_OFFICER_NAME` / `GRIEVANCE_OFFICER_EMAIL` — leave blank in pilot. Required only when `NODE_ENV=production` and `APP_STAGE=launch`.
- `KLIPY_API_KEY` — GIF, sticker, and meme search. Without it, search is hidden and uploads still work.
- `GOOGLE_SAFE_BROWSING_API_KEY` — Safe Browsing Lookup API v4. Without it, the local blocklist is used.
- Google OAuth client values for Calendar sync, which stays off until `GOOGLE_CALENDAR_SYNC=1`.
- `NOTICE_LLM_URL` / `NOTICE_LLM_API_KEY` — optional notice extraction.
- `GEMINI_API_KEY` / `GEMINI_MODEL` — Drop bot classification ("Drop a post") via Gemini. Without the key, deterministic rules still handle obvious drops.
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` — optional Web Push.

## Database

`cursor-app.json` declares Postgres. Published builds run `scripts/migrate.mjs`.

## Deploy on Railway

The repo ships `railway.toml` (RAILPACK builder, `npm start` with `prestart` migrations, `/api/health` check). The service needs:

- `DATABASE_URL` — reference the Railway Postgres service (`${{Postgres.DATABASE_URL}}`).
- `UPLOAD_SIGNING_KEY` — long random string.
- `ADMIN_EMAILS` — comma-separated emails that get admin access.
- `APP_STAGE` — `pilot` or `launch`; `APP_STAGE=launch` additionally requires `GRIEVANCE_OFFICER_NAME` and `GRIEVANCE_OFFICER_EMAIL`.
- `APP_URL` — public URL.

## Keys and optional integrations

Features degrade gracefully when their key is missing, but they stay off until configured:

- `KLIPY_API_KEY` — GIF, sticker, and meme search.
- `GOOGLE_SAFE_BROWSING_API_KEY` — remote link safety checks (local blocklist otherwise).
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — Web Push notifications.
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` + `GOOGLE_CALENDAR_SYNC=1` — Google Calendar sync.
- `NOTICE_LLM_URL`, `NOTICE_LLM_API_KEY`, `NOTICE_LLM_MODEL` — notice extraction.
- `GEMINI_API_KEY`, `GEMINI_MODEL` — Drop bot ("Drop a post") classifies pasted text, links, and PDFs with Google Gemini. Set `GEMINI_API_KEY` on Railway to turn on the model for fuzzy drops; without it, the rules path still posts obvious ones (forms links, code, events, notices).
- `OBJECT_STORE_BUCKET`, `OBJECT_STORE_REGION`, `OBJECT_STORE_ENDPOINT`, `OBJECT_STORE_ACCESS_KEY`, `OBJECT_STORE_SECRET_KEY` — S3-compatible uploads; without it uploads live on the attached volume at `/app/.uploads`.

Sign-in currently uses the demo OTP (`482917`); real email delivery is not wired yet.

## Reset demo data and go live with real content

1. Set `SEED_DEMO_DATA=0` in the service variables so demo events/samples are not re-created.
2. From a shell with production `DATABASE_URL` (for example `railway run --service campusly`), run:

   ```bash
   CONFIRM_RESET=1 npm run reset:demo
   ```

   This truncates every application table except `schema_migrations` and `colleges`.
3. Sign in with an `ADMIN_EMAILS` address to create the first admin user, then upload real notes, snippets, events, news, and notices through the app. (The seed tables are empty; existing students can sign in again and onboard.)
