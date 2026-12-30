import { describe, expect, it } from "vitest";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { canReadSharePage, canViewCircle } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { resolveTheme } from "@/lib/theme";
import { eventIcs } from "@/lib/ics";
import { sql } from "@/lib/db";

describe("pagination", () => {
  it("round-trips a cursor and caps page size", () => {
    const cursor = encodeCursor("2026-12-30T14:00:00.000Z", "note-dp-trees");
    expect(decodeCursor(cursor)).toEqual({ at: "2026-12-30T14:00:00.000Z", id: "note-dp-trees" });
    expect(pageLimit("100", 20, 40)).toBe(40);
    expect(pageLimit(null, 20, 40)).toBe(20);
    expect(cursorStamp(new Date("2026-12-30T14:00:00.000Z"))).toBe("2026-12-30T14:00:00.000Z");
  });
});

describe("permissions", () => {
  it("hides private circles from non-members", () => {
    expect(canViewCircle({ visibility: "private", isMember: false })).toBe(false);
    expect(canViewCircle({ visibility: "invite", isMember: false })).toBe(false);
    expect(canViewCircle({ visibility: "private", isMember: true })).toBe(true);
    expect(canViewCircle({ visibility: "public", isMember: false })).toBe(true);
  });

  it("allows signed-out share pages", () => {
    expect(canReadSharePage()).toBe(true);
  });
});

describe("theme resolution", () => {
  it("prefers the circle theme, then the conversation, then the app", () => {
    expect(resolveTheme({ circleTheme: "mango", conversationTheme: "pastel", appTheme: "neon-night" })).toBe("mango");
    expect(resolveTheme({ conversationTheme: "pastel", appTheme: "neon-night" })).toBe("pastel");
    expect(resolveTheme({ appTheme: "nope" })).toBe("chai-sunset");
  });
});

describe("rate limits", () => {
  it("allows requests up to the limit and then blocks", async () => {
    const key = `unit-${Date.now()}`;
    expect(await rateLimit(key, 2, 60)).toBe(true);
    expect(await rateLimit(key, 2, 60)).toBe(true);
    expect(await rateLimit(key, 2, 60)).toBe(false);
  });
});

describe("counters", () => {
  it("increments a note like once", async () => {
    await sql("delete from note_likes where note_id = 'note-maths' and user_id = 'u-karan'");
    const before = await sql<{ likes: number }>("select likes from notes where id = 'note-maths'");
    await sql(
      `with ins as (
         insert into note_likes (note_id, user_id, college_id) values ('note-maths', 'u-karan', 'col-vgu')
         on conflict do nothing returning note_id
       )
       update notes set likes = likes + 1 where id in (select note_id from ins)`,
    );
    await sql(
      `with ins as (
         insert into note_likes (note_id, user_id, college_id) values ('note-maths', 'u-karan', 'col-vgu')
         on conflict do nothing returning note_id
       )
       update notes set likes = likes + 1 where id in (select note_id from ins)`,
    );
    const after = await sql<{ likes: number }>("select likes from notes where id = 'note-maths'");
    expect(Number(after[0]?.likes)).toBe(Number(before[0]?.likes) + 1);
  });
});

describe("calendar", () => {
  it("emits an ics event", () => {
    const ics = eventIcs({
      id: "evt-metamask",
      title: "Builders Night",
      description: "Bring a laptop",
      starts_at: "2026-12-30T12:00:00.000Z",
      ends_at: "2026-12-30T14:00:00.000Z",
      place: "VGU",
    });
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Builders Night");
  });
});
