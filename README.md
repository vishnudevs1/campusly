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
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` — optional Web Push.

## Database

`cursor-app.json` declares Postgres. Published builds run `scripts/migrate.mjs`.
