import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ingestWhatsAppMessage } from "../src/lib/event-ingest";
import { sql } from "../src/lib/db";

type FixtureMessage = {
  id: string;
  sender: string;
  group: { id: string; name: string };
  timestamp: string;
  text: string;
  image?: string;
};

async function main() {
  process.env.PGLITE_DIR = await mkdtemp(path.join(os.tmpdir(), "campusly-whatsapp-demo-"));
  const fixtureDir = path.resolve("tests/fixtures/whatsapp");
  const fixtures = JSON.parse(await readFile(path.join(fixtureDir, "messages.json"), "utf8")) as FixtureMessage[];

  console.log(`Feeding ${fixtures.length} fixture WhatsApp messages through the ingest pipeline\n`);
  for (const message of fixtures) {
    const image = message.image ? await readFile(path.join(fixtureDir, message.image)) : undefined;
    const result = await ingestWhatsAppMessage({
      source: "whatsapp",
      groupId: message.group.id,
      groupName: message.group.name,
      messageId: message.id,
      sender: message.sender,
      text: message.text,
      image,
      imageMime: image ? "image/png" : undefined,
      receivedAt: message.timestamp,
    });
    const detail =
      "candidate" in result
        ? ` -> ${result.candidate.title} @ ${result.candidate.startsAt} (${result.candidate.place}, ${result.candidate.category})`
        : "reason" in result
          ? ` (${result.reason})`
          : "";
    const id = "eventId" in result ? ` [${result.eventId}]` : "";
    console.log(`- ${message.id}: ${result.status}${detail}${id}`);
  }

  const pending = await sql<{
    id: string;
    title: string;
    starts_at: string;
    place: string;
    category: string;
    host: string;
    source_url: string | null;
    approval_status: string;
    ingest_meta: { groupName?: string; sender?: string };
  }>(
    `select id, title, starts_at, place, category, host, source_url, approval_status, ingest_meta
     from events where ingest_source = 'whatsapp' and approval_status = 'pending'
     order by created_at asc`,
  );
  console.log(`\nPending Campusly events awaiting moderator approval: ${pending.length}`);
  for (const event of pending) {
    console.log(
      JSON.stringify(
        {
          id: event.id,
          title: event.title,
          startsAt: new Date(event.starts_at).toISOString(),
          place: event.place,
          category: event.category,
          organizer: event.host,
          registrationUrl: event.source_url,
          group: event.ingest_meta?.groupName ?? null,
          approvalStatus: event.approval_status,
        },
        null,
        2,
      ),
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
