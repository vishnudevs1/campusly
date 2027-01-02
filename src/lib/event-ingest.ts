import { sqlAs } from "./db";
import {
  eventCandidateSchema,
  eventsLookAlike,
  extractEventCandidate,
  type EventCandidate,
} from "./whatsapp-events";

export type WhatsAppIngestMessage = {
  source?: string;
  groupId?: string;
  groupName?: string;
  messageId?: string;
  sender?: string;
  text?: string;
  image?: Buffer;
  imageMime?: string;
  receivedAt?: string;
};

export type IngestResult =
  | { status: "pending"; eventId: string; messageKey: string; candidate: EventCandidate; rawText: string }
  | { status: "duplicate"; eventId: string; messageKey: string; candidate: EventCandidate }
  | { status: "ignored"; reason: "not_event"; messageKey: string }
  | { status: "skipped"; reason: "empty" | "no_date" | "invalid"; messageKey: string };

const SYSTEM_ACTOR = { id: "system", role: "admin" };
const INGEST_AUTHOR = {
  id: "u-whatsapp-ingest",
  email: "whatsapp.events@vgu.ac.in",
  name: "WhatsApp Events",
  initials: "WA",
};

async function ensureIngestAuthor() {
  await sqlAs(
    SYSTEM_ACTOR,
    `insert into users (id, email, name, initials, college, onboarded)
     values ($1, $2, $3, $4, 'VGU Jaipur', true)
     on conflict (id) do nothing`,
    [INGEST_AUTHOR.id, INGEST_AUTHOR.email, INGEST_AUTHOR.name, INGEST_AUTHOR.initials],
  );
  return INGEST_AUTHOR.id;
}

function messageKeyFor(input: WhatsAppIngestMessage) {
  const source = (input.source || "whatsapp").trim().toLowerCase();
  const group = (input.groupId || "unknown").trim();
  if (input.messageId) return `${source}:${group}:${input.messageId}`;
  const basis = `${input.text || ""}:${input.receivedAt || ""}`;
  let hash = 2166136261;
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${source}:${group}:${(hash >>> 0).toString(16)}`;
}

async function findDuplicate(candidate: EventCandidate, registrationUrl: string | null) {
  const rows = await sqlAs<{
    id: string;
    title: string;
    starts_at: string | Date;
    description: string;
    source_url: string | null;
  }>(
    SYSTEM_ACTOR,
    `select id, title, starts_at, description, source_url
     from events
     where college_id = 'col-vgu' and deleted_at is null and approval_status <> 'rejected'
     order by created_at asc`,
  );
  for (const row of rows) {
    const startsAt = new Date(row.starts_at).toISOString();
    if (registrationUrl && row.source_url && row.source_url === registrationUrl) return row.id;
    if (eventsLookAlike(candidate, { title: row.title, startsAt, description: row.description })) return row.id;
  }
  return null;
}

export async function ingestWhatsAppMessage(input: WhatsAppIngestMessage): Promise<IngestResult> {
  const messageKey = messageKeyFor(input);
  const existing = await sqlAs<{ id: string }>(
    SYSTEM_ACTOR,
    `select id from events where ingest_key = $1 limit 1`,
    [messageKey],
  );
  if (existing[0]) {
    const rows = await sqlAs<{ title: string; starts_at: string | Date; place: string; campus: string; category: string }>(
      SYSTEM_ACTOR,
      `select title, starts_at, place, campus, category from events where id = $1`,
      [existing[0].id],
    );
    const row = rows[0];
    return {
      status: "duplicate",
      eventId: existing[0].id,
      messageKey,
      candidate: {
        title: row?.title ?? "Campus event",
        startsAt: new Date(row?.starts_at ?? Date.now()).toISOString(),
        place: row?.place ?? "VGU Jaipur",
        campus: row?.campus ?? "VGU Jaipur",
        category: (row?.category as EventCandidate["category"]) ?? "Campus",
        organizer: "",
        description: "",
        registrationUrl: null,
      },
    };
  }

  const text = (input.text ?? "").trim();
  if (!text && !input.image) return { status: "skipped", reason: "empty", messageKey };

  const extraction = await extractEventCandidate({
    text,
    image: input.image,
    mime: input.imageMime,
  });
  if (!extraction.candidate) {
    const reason = extraction.lowConfidence.includes("date") ? "no_date" : "not_event";
    return reason === "no_date"
      ? { status: "skipped", reason: "no_date", messageKey }
      : { status: "ignored", reason: "not_event", messageKey };
  }
  const parsed = eventCandidateSchema.safeParse(extraction.candidate);
  if (!parsed.success) return { status: "skipped", reason: "invalid", messageKey };
  const candidate = parsed.data;
  const registrationUrl = candidate.registrationUrl ?? null;

  const duplicateId = await findDuplicate(candidate, registrationUrl);
  if (duplicateId) {
    return { status: "duplicate", eventId: duplicateId, messageKey, candidate };
  }

  const authorId = await ensureIngestAuthor();
  const id = `evt-${crypto.randomUUID()}`;
  const meta = {
    source: (input.source || "whatsapp").toLowerCase(),
    groupId: input.groupId ?? null,
    groupName: input.groupName ?? null,
    sender: input.sender ?? null,
    messageId: input.messageId ?? null,
    receivedAt: input.receivedAt ?? null,
    method: extraction.method,
    lowConfidence: extraction.lowConfidence,
    rawText: extraction.text.slice(0, 2000),
  };
  await sqlAs(
    SYSTEM_ACTOR,
    `insert into events
      (id, author_id, title, description, starts_at, ends_at, place, campus, category, college_id, official, approval_status, host, source_url, ingest_source, ingest_key, ingest_meta)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'col-vgu',false,'pending',$10,$11,$12,$13,$14::jsonb)`,
    [
      id,
      authorId,
      candidate.title,
      candidate.description ?? "",
      candidate.startsAt,
      candidate.endsAt ?? null,
      candidate.place,
      candidate.campus,
      candidate.category,
      candidate.organizer ?? "",
      registrationUrl,
      meta.source,
      messageKey,
      JSON.stringify(meta),
    ],
  );
  await sqlAs(
    SYSTEM_ACTOR,
    `insert into conversations (id, kind, item_kind, item_id, title, college_id)
     values ($1, 'thread', 'event', $2, $3, 'col-vgu')
     on conflict (id) do nothing`,
    [`thread-${id}`, id, candidate.title],
  );
  return { status: "pending", eventId: id, messageKey, candidate, rawText: extraction.text };
}
