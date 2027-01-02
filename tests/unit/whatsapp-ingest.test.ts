import { readFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { sql } from "@/lib/db";
import { ingestWhatsAppMessage } from "@/lib/event-ingest";
import { POST as ingestRoute } from "@/app/api/events/ingest/route";
import {
  eventsLookAlike,
  extractEventCandidate,
  heuristicEventCandidate,
  isEventishText,
  setEventLlm,
} from "@/lib/whatsapp-events";

type FixtureMessage = {
  id: string;
  sender: string;
  group: { id: string; name: string };
  timestamp: string;
  text: string;
  image?: string;
};

const NOW = new Date("2027-01-02T04:00:00.000Z");
const fixtureDir = "tests/fixtures/whatsapp";

async function loadFixtures() {
  return JSON.parse(await readFile(`${fixtureDir}/messages.json`, "utf8")) as FixtureMessage[];
}

async function fixtures() {
  const messages = await loadFixtures();
  return Promise.all(
    messages.map(async (message) => ({
      ...message,
      imageBytes: message.image ? await readFile(`${fixtureDir}/${message.image}`) : undefined,
    })),
  );
}

afterEach(() => {
  setEventLlm(null);
});

describe("WhatsApp event signal detection", () => {
  it("flags event announcements and skips class chatter", async () => {
    const messages = await loadFixtures();
    expect(isEventishText(messages[0]!.text)).toBe(true);
    expect(isEventishText(messages[1]!.text)).toBe(true);
    expect(isEventishText(messages[3]!.text)).toBe(false);
  });
});

describe("heuristic event extraction", () => {
  it("pulls title, date, venue, organizer, and registration link from a group message", async () => {
    const messages = await loadFixtures();
    const candidate = heuristicEventCandidate(messages[0]!.text, NOW);
    expect(candidate).not.toBeNull();
    expect(candidate!.title).toContain("TEDxVGU 2027");
    expect(candidate!.startsAt).toBe("2027-01-18T17:00:00+05:30");
    expect(candidate!.place).toContain("Auditorium Block C");
    expect(candidate!.organizer).toContain("VGU Student Council");
    expect(candidate!.registrationUrl).toBe("https://tedxvgu.in/register");
    expect(candidate!.category).toBe("Cultural");
  });

  it("resolves weekday-relative dates in IST", async () => {
    const messages = await loadFixtures();
    const candidate = heuristicEventCandidate(messages[1]!.text, NOW);
    expect(candidate?.startsAt).toBe("2027-01-02T11:00:00+05:30");
    expect(candidate?.place).toContain("Lab 3");
    expect(candidate?.category).toBe("Workshops");
  });

  it("returns null when the message has no date", async () => {
    expect(heuristicEventCandidate("Hackathon registrations are open, link in bio", NOW)).toBeNull();
  });

  it("uses an injected LLM when configured and falls back to the heuristic on error", async () => {
    setEventLlm(async () => ({
      title: "TEDxVGU 2027",
      startsAt: "2027-01-18T17:00:00+05:30",
      endsAt: null,
      place: "Auditorium Block C",
      campus: "VGU Jaipur",
      category: "Cultural",
      organizer: "VGU Student Council",
      description: "Talks and performances",
      registrationUrl: "https://tedxvgu.in/register",
    }));
    const extracted = await extractEventCandidate({ text: "TEDxVGU event on 18 Jan", now: NOW });
    expect(extracted.method).toBe("llm");
    expect(extracted.candidate?.title).toBe("TEDxVGU 2027");

    setEventLlm(async () => {
      throw new Error("LLM down");
    });
    const messages = await loadFixtures();
    const fallback = await extractEventCandidate({ text: messages[0]!.text, now: NOW });
    expect(fallback.method).toBe("heuristic");
    expect(fallback.candidate?.startsAt).toBe("2027-01-18T17:00:00+05:30");
  });
});

describe("event look-alike scoring", () => {
  it("matches reworded announcements on the same day and ignores different events", () => {
    expect(
      eventsLookAlike(
        { title: "TEDxVGU 2027", startsAt: "2027-01-18T17:00:00+05:30" },
        { title: "TEDx VGU 2027", startsAt: "2027-01-18T17:00:00+05:30" },
      ),
    ).toBe(true);
    expect(
      eventsLookAlike(
        { title: "TEDxVGU 2027", startsAt: "2027-01-18T17:00:00+05:30" },
        { title: "Git & GitHub Workshop", startsAt: "2027-01-02T11:00:00+05:30" },
      ),
    ).toBe(false);
  });
});

describe("ingesting WhatsApp messages into pending Campusly events", () => {
  it("creates pending events, dedupes repeats, and keeps chatter out", async () => {
    await sql("delete from events where ingest_source = 'whatsapp'");
    const loaded = await fixtures();
    const tag = Date.now();
    const results = [];
    for (const message of loaded) {
      results.push(
        await ingestWhatsAppMessage({
          groupId: message.group.id,
          groupName: message.group.name,
          messageId: `${message.id}-${tag}`,
          sender: message.sender,
          text: message.text,
          image: message.imageBytes,
          imageMime: message.imageBytes ? "image/png" : undefined,
          receivedAt: message.timestamp,
        }),
      );
    }
    expect(results.map((result) => result.status)).toEqual([
      "pending",
      "pending",
      "duplicate",
      "ignored",
      "pending",
    ]);

    const tedEventId = results[0]!.status === "pending" ? results[0]!.eventId : "";
    expect(results[2]!.status === "duplicate" && results[2]!.eventId).toBe(tedEventId);

    const poster = results[4]!;
    if (poster.status !== "pending") throw new Error("poster message should create a pending event");
    expect(poster.candidate.title).toContain("CODERED HACKATHON");
    expect(poster.candidate.startsAt).toBe("2027-01-22T10:00:00+05:30");
    expect(poster.candidate.place).toContain("VGU Auditorium");
    expect(poster.candidate.registrationUrl).toBe("https://codered.vgu.ac.in");

    const rows = await sql<{
      id: string;
      title: string;
      approval_status: string;
      author_id: string;
      ingest_source: string;
      source_url: string | null;
    }>(
      `select id, title, approval_status, author_id, ingest_source, source_url from events where ingest_key in ($1, $2, $3)`,
      loaded[0] && loaded[4]
        ? [0, 1, 4].map((index) => `whatsapp:${loaded[index]!.group.id}:${loaded[index]!.id}-${tag}`)
        : [],
    );
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.approval_status === "pending")).toBe(true);
    expect(rows.every((row) => row.ingest_source === "whatsapp")).toBe(true);
    expect(rows.every((row) => row.author_id === "u-whatsapp-ingest")).toBe(true);

    const again = await ingestWhatsAppMessage({
      groupId: loaded[0]!.group.id,
      groupName: loaded[0]!.group.name,
      messageId: `${loaded[0]!.id}-${tag}`,
      sender: loaded[0]!.sender,
      text: loaded[0]!.text,
      receivedAt: loaded[0]!.timestamp,
    });
    expect(again.status).toBe("duplicate");
    expect(again.status === "duplicate" && again.eventId).toBe(tedEventId);
  });
});

describe("POST /api/events/ingest", () => {
  const original = { ...process.env };

  function request(body: unknown, token?: string) {
    return new Request("http://localhost/api/events/ingest", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 200) + 1}`,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  afterEach(() => {
    process.env.WHATSAPP_EVENT_INGEST = original.WHATSAPP_EVENT_INGEST;
    process.env.WHATSAPP_INGEST_SECRET = original.WHATSAPP_INGEST_SECRET;
  });

  it("stays off until the flag and bearer secret are configured", async () => {
    delete process.env.WHATSAPP_EVENT_INGEST;
    const off = await ingestRoute(request({ messages: [{ text: "hi" }] }, "secret"));
    expect(off.status).toBe(404);

    process.env.WHATSAPP_EVENT_INGEST = "1";
    process.env.WHATSAPP_INGEST_SECRET = "test-ingest-secret";
    const unauthorized = await ingestRoute(request({ messages: [{ text: "hi" }] }, "wrong"));
    expect(unauthorized.status).toBe(401);
  });

  it("queues pending events for an authorized bridge batch", async () => {
    await sql("delete from events where ingest_source = 'whatsapp'");
    process.env.WHATSAPP_EVENT_INGEST = "1";
    process.env.WHATSAPP_INGEST_SECRET = "test-ingest-secret";
    const tag = Date.now();
    const res = await ingestRoute(
      request(
        {
          source: "whatsapp",
          group: { id: "120363000000000001@g.us", name: "VGU Events & Fests" },
          messages: [
            {
              id: `route-tedx-${tag}`,
              sender: "919812345678@s.whatsapp.net",
              timestamp: "2027-01-02T09:15:00.000Z",
              text: "TEDxVGU 2027\n18 January 2027, 5:00 PM at Auditorium Block C\nRegister: https://tedxvgu.in/register",
            },
            { id: `route-chatter-${tag}`, text: "Anyone has the OS unit 2 notes PDF?" },
          ],
        },
        "test-ingest-secret",
      ),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { results: Array<{ status: string; eventId: string | null }> };
    expect(body.results.map((result) => result.status)).toEqual(["pending", "ignored"]);
    const eventId = body.results[0]!.eventId!;
    const rows = await sql<{ approval_status: string; ingest_source: string }>(
      "select approval_status, ingest_source from events where id = $1",
      [eventId],
    );
    expect(rows[0]).toEqual({ approval_status: "pending", ingest_source: "whatsapp" });
  });
});
