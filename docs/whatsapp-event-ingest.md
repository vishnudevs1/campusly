# WhatsApp → Campusly event ingestion

Turns event announcements posted in WhatsApp groups into **pending** Campusly events for a moderator to approve.

## How hapn.info gets its events

Evidence from the public site (checked January 2027):

- `hapn.info/submit-event/` is a public form (title, poster upload, date/time, venue, organizer, categories,
  registration link) whose script inserts directly into the Supabase table `event_submissions`.
- The page says "Your event will be reviewed by the Hapn admin. It will not appear publicly unless approved."
- `hapn.info/admin/login.html` plus Supabase auth JS is the only admin surface, and `events.js` only *reads*
  `from('events')`. Nothing in their public JS scrapes Instagram/WhatsApp or polls another source.

So Hapn is manual crowd submission + admin approval. Its weakness is supply: someone has to remember to submit.
Campusly's automated capture removes that step for VGU groups while keeping the same human approval gate.

## How the pipeline works

```
WhatsApp groups ──▶ whatsapp-bridge/ (Baileys, paired phone) ──✅ POST ──▶ /api/events/ingest
                                                                              │
                                                       event-ish? ──▶ extract (LLM, else heuristic / OCR poster)
                                                                              │
                                                       dedupe vs events ──▶ insert events.approval_status = 'pending'
                                                                              │
                                              moderator opens /events → Pending events → Approve / Reject
```

- Detection: event keywords in text, or any poster image (OCR via the existing `tesseract.js` path).
- Extraction: configured LLM (`EVENT_INGEST_LLM_*`, falls back to `NOTICE_LLM_*`) with a deterministic
  IST-date heuristic when no LLM is configured.
- Reuse: writes to the existing `events` table with `approval_status = 'pending'`, `official = false`,
  `host` = organizer, `source_url` = registration link. Migration `030_event_ingest.sql` adds
  `ingest_source`, `ingest_key`, `ingest_meta` (no new tables).
- Dedupe: same WhatsApp message id, same registration URL, same normalized title, or a close title/description
  fingerprint within 2 days of an existing event → `duplicate`, nothing inserted.
- Pending events show up in the existing **Pending events** approval queue on `/events` for admins,
  moderators and class reps. Nothing goes live unconfirmed.

## Capture option chosen: Baileys (unofficial WhatsApp Web client)

| Option | Verdict |
| --- | --- |
| Baileys / whatsapp-web.js on a cloud box | **Chosen** — no phone left behind, reads group text + images directly |
| Android notification listener on a spare phone | Works but only sees notification previews, misses images, needs a phone online |
| Forward-to-bot | No ban risk but manual forwarding, defeats the "automatic" goal |

**Ban risk:** Baileys is unofficial; WhatsApp can rate-limit or ban a number that uses it. Pair a spare SIM that
is already in the groups, never a primary number, and watch one group first.

**One-time step for Vishnu:** on a small always-on machine run the bridge
(`whatsapp-bridge/README.md`) and scan the QR code once with **WhatsApp → Linked devices → Link a device** on
the phone holding the spare number. The session is saved outside the repo (`WHATSAPP_SESSION_DIR`) and
reconnects without another scan.

## Turning it on

1. Deploy Campusly with:
   ```bash
   WHATSAPP_EVENT_INGEST=1
   WHATSAPP_INGEST_SECRET=<long random string>
   ```
   Optionally `EVENT_INGEST_LLM_URL`, `EVENT_INGEST_LLM_API_KEY`, `EVENT_INGEST_LLM_MODEL` (or reuse `NOTICE_LLM_*`).
2. Run the bridge with `CAMPUSLY_INGEST_URL=https://<host>/api/events/ingest`, the same secret, and
   `WHATSAPP_GROUPS` = comma-separated group titles or `@g.us` ids (empty = all groups).
3. Scan the QR once. New event-ish messages become pending events within a few seconds.
4. Approve: sign in as an admin/moderator/class rep, open **Events → Pending events**, check the extracted
   date/venue and tap Approve or Reject.

## Local demo and tests

```bash
npm run demo:whatsapp          # feeds tests/fixtures/whatsapp/messages.json + poster through the pipeline
npx vitest run tests/unit/whatsapp-ingest.test.ts
```

The fixtures cover a text announcement, a weekday-relative workshop, a duplicate reminder, class chatter,
and a poster image whose text is OCR'd into a pending event.

## Known limits

- The poster image itself is not stored as an event photo yet (only its OCR text).
- Heuristic dates follow Indian date order and IST; ambiguous messages without a date are skipped (`no_date`)
  rather than guessed.
- The bridge runs as a separate process; keep it on a host that stays online, and back up nothing from the
  session dir.
