# Campusly WhatsApp bridge (prototype)

Reads selected WhatsApp groups through a linked WhatsApp Web session (Baileys) and forwards messages to
Campusly's `/api/events/ingest` endpoint, where they become **pending** events until a moderator approves them.

> This uses an unofficial WhatsApp client. WhatsApp does not support bots on personal accounts and could
> rate-limit or ban the number you pair. Use a spare SIM/number that is already a member of the target groups,
> never a personal primary number, and start with one or two groups.

## One-time setup

1. In Campusly set `WHATSAPP_EVENT_INGEST=1` and a long random `WHATSAPP_INGEST_SECRET`.
2. On a small always-on machine (VPS or cloud box), copy this folder and run:
   ```bash
   cd whatsapp-bridge
   npm install
   CAMPUSLY_INGEST_URL="https://<campusly-host>/api/events/ingest" \
   WHATSAPP_INGEST_SECRET="<same secret>" \
   WHATSAPP_GROUPS="VGU Events & Fests,120363000000000001@g.us" \
   npm start
   ```
3. A QR code prints in the terminal. On the phone that owns the WhatsApp account open
   **WhatsApp → Linked devices → Link a device** and scan it.
4. The bridge logs `Connected` and the groups it is listening to. Leave it running.

## Environment

| Variable | Required | Meaning |
| --- | --- | --- |
| `CAMPUSLY_INGEST_URL` | yes | Full URL of `/api/events/ingest` |
| `WHATSAPP_INGEST_SECRET` | yes | Must match Campusly's `WHATSAPP_INGEST_SECRET` |
| `WHATSAPP_GROUPS` | no | Comma-separated group **names** or `@g.us` ids. Empty = every group the account is in. |
| `WHATSAPP_SESSION_DIR` | no | Where Baileys keeps the linked session. Default `~/.campusly/whatsapp-session`. Keep it out of git. |
| `WHATSAPP_BRIDGE_LOG` | no | Pino level for Baileys logs (default `warn`). |

## Safety notes

- The session folder holds the linked-device credentials. It lives outside this repo; never commit it or copy it
  into a bug report. To unpair, delete the folder and remove the device in WhatsApp → Linked devices.
- The bridge only reads messages in the selected groups and sends no WhatsApp messages.
- Media is downloaded only for images, and only to send to Campusly for OCR.
