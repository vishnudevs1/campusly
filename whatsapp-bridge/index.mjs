import os from "node:os";
import path from "node:path";
import {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  makeWASocket,
  useMultiFileAuthState as loadWhatsAppAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";

const INGEST_URL = (process.env.CAMPUSLY_INGEST_URL || "").trim();
const SECRET = (process.env.WHATSAPP_INGEST_SECRET || "").trim();
const SESSION_DIR = (process.env.WHATSAPP_SESSION_DIR || path.join(os.homedir(), ".campusly", "whatsapp-session")).trim();
const ALLOWED_GROUPS = (process.env.WHATSAPP_GROUPS || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

if (!INGEST_URL || !SECRET) {
  console.error("Set CAMPUSLY_INGEST_URL (e.g. https://campusly.example/api/events/ingest) and WHATSAPP_INGEST_SECRET first.");
  process.exit(1);
}

const logger = pino({ level: process.env.WHATSAPP_BRIDGE_LOG || "warn" });
const groups = new Map();
const queue = [];
let flushTimer = null;

function unwrap(message) {
  if (!message) return null;
  if (message.ephemeralMessage?.message) return unwrap(message.ephemeralMessage.message);
  if (message.viewOnceMessage?.message) return unwrap(message.viewOnceMessage.message);
  if (message.viewOnceMessageV2?.message) return unwrap(message.viewOnceMessageV2.message);
  return message;
}

function groupAllowed(jid, subject) {
  if (!ALLOWED_GROUPS.length) return true;
  const label = (subject || "").toLowerCase();
  return ALLOWED_GROUPS.some((entry) => entry === jid || entry.toLowerCase() === label);
}

async function refreshGroups(sock) {
  try {
    const participating = await sock.groupFetchAllParticipating();
    for (const [jid, meta] of Object.entries(participating)) {
      groups.set(jid, meta.subject || "");
    }
    if (ALLOWED_GROUPS.length) {
      const names = [...groups.entries()]
        .filter(([jid, subject]) => groupAllowed(jid, subject))
        .map(([jid, subject]) => `${subject} (${jid})`);
      console.log(`Listening to ${names.length} group(s): ${names.join(", ") || "none matched WHATSAPP_GROUPS yet"}`);
      for (const entry of ALLOWED_GROUPS) {
        if (entry.endsWith("@g.us")) continue;
        if (![...groups.values()].some((subject) => subject.toLowerCase() === entry.toLowerCase())) {
          console.warn(`Group name "${entry}" not found yet; check the exact title or use the @g.us id.`);
        }
      }
    } else {
      console.log("WHATSAPP_GROUPS is empty: listening to every group this account is in.");
    }
  } catch (error) {
    logger.warn({ error: String(error) }, "group list fetch failed");
  }
}

async function flush() {
  flushTimer = null;
  if (!queue.length) return;
  const batch = queue.splice(0, 20);
  const first = batch[0];
  try {
    const res = await fetch(INGEST_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${SECRET}` },
      body: JSON.stringify({
        source: "whatsapp",
        group: { id: first.groupId, name: first.groupName },
        messages: batch.map((entry) => ({
          id: entry.id,
          sender: entry.sender,
          text: entry.text,
          imageBase64: entry.imageBase64,
          imageMime: entry.imageMime,
          timestamp: entry.timestamp,
        })),
      }),
    });
    if (!res.ok) {
      console.error(`Campusly ingest failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
      return;
    }
    const body = await res.json();
    for (const result of body.results || []) {
      if (result.status !== "ignored") {
        console.log(`${result.status}${result.title ? `: ${result.title}` : ""}${result.eventId ? ` [${result.eventId}]` : ""}`);
      }
    }
  } catch (error) {
    console.error(`Campusly ingest error: ${String(error).slice(0, 200)}`);
  }
}

function enqueue(entry) {
  queue.push(entry);
  if (!flushTimer) flushTimer = setTimeout(flush, 2500);
}

async function onMessage(sock, msg) {
  if (!msg.message || !msg.key || msg.key.fromMe) return;
  const jid = msg.key.remoteJid || "";
  if (!jid.endsWith("@g.us")) return;
  const groupName = groups.get(jid) || "";
  if (!groupAllowed(jid, groupName)) return;

  const content = unwrap(msg.message);
  const image = content?.imageMessage;
  const text =
    content?.conversation ||
    content?.extendedTextMessage?.text ||
    image?.caption ||
    content?.videoMessage?.caption ||
    "";
  if (!image && !text) return;

  const entry = {
    id: msg.key.id || undefined,
    sender: msg.key.participant || undefined,
    text,
    imageBase64: undefined,
    imageMime: undefined,
    timestamp: msg.messageTimestamp ? new Date(Number(msg.messageTimestamp) * 1000).toISOString() : undefined,
    groupId: jid,
    groupName,
  };
  if (image) {
    try {
      const buffer = await downloadMediaMessage(msg, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
      entry.imageBase64 = Buffer.from(buffer).toString("base64");
      entry.imageMime = image.mimetype || "image/jpeg";
    } catch (error) {
      logger.warn({ error: String(error) }, "poster download failed");
    }
  }
  enqueue(entry);
}

async function start() {
  const { state, saveCreds } = await loadWhatsAppAuthState(SESSION_DIR);
  const sock = makeWASocket({
    auth: state,
    logger,
    browser: Browsers.ubuntu("Chrome"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const message of messages) {
      try {
        await onMessage(sock, message);
      } catch (error) {
        logger.warn({ error: String(error) }, "message handling failed");
      }
    }
  });
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("\nScan this QR with WhatsApp → Linked devices → Link a device:\n");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      console.log(`Connected. Session stored at ${SESSION_DIR} (keep it off git).`);
      refreshGroups(sock);
      setInterval(() => refreshGroups(sock), 60 * 60 * 1000).unref();
    }
    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      if (statusCode === DisconnectReason.loggedOut) {
        console.error("Logged out from WhatsApp. Delete the session dir and pair again.");
        process.exit(1);
      }
      console.log("Connection closed, reconnecting…");
      setTimeout(start, 3000);
    }
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
