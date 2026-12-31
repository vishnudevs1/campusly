import { describe, expect, it } from "vitest";
import { sql } from "@/lib/db";
import { formatEventSpan } from "@/lib/format";
import { ensureVguEvents } from "@/lib/vgu-event-seed";
import { MADE_UP_EVENT_IDS, UNIFEST_PROGRAMME, VGU_EVENT_DEADLINES, VGU_EVENTS } from "@/seed/vgu-events";

describe("vgu event seed", () => {
  it("keeps the four sourced campus events and their source links", () => {
    expect(VGU_EVENTS.map((event) => event.id)).toEqual([
      "evt-convocation",
      "evt-unifest",
      "evt-codered-hack",
      "evt-codered-design",
    ]);
    expect(VGU_EVENTS.every((event) => event.sourceUrl.startsWith("https://"))).toBe(true);
    expect(VGU_EVENTS.find((event) => event.id === "evt-convocation")?.startsAt).toContain("2027-01-12T09:00:00");
    expect(VGU_EVENTS.find((event) => event.id === "evt-unifest")?.sourceUrl).toContain("UNIFEST-2026-27-Brochure.pdf");
    expect(MADE_UP_EVENT_IDS).toContain("evt-metamask");
  });

  it("gives UNIFEST five festival days, venues, and a photo wall", () => {
    const fest = VGU_EVENTS.find((event) => event.id === "evt-unifest");
    expect(fest?.multiDay).toBe(true);
    expect(fest?.days).toHaveLength(5);
    expect(fest?.days[0]?.slots.some((slot) => slot.title === "Cultural Procession")).toBe(true);
    expect(fest?.venues.length).toBeGreaterThan(1);
    expect(fest?.photos.length).toBeGreaterThan(1);
    expect(UNIFEST_PROGRAMME).toHaveLength(28);
  });

  it("adds the two registration deadlines", () => {
    expect(VGU_EVENT_DEADLINES.map((item) => item.dueAt)).toEqual([
      "2027-01-13T23:59:00+05:30",
      "2027-01-20T23:59:00+05:30",
    ]);
  });

  it("formats a multi-day span", () => {
    expect(formatEventSpan("2027-01-16T09:00:00+05:30", "2027-01-20T20:00:00+05:30")).toContain("16 Jan 2027");
    expect(formatEventSpan("2027-01-16T09:00:00+05:30", "2027-01-20T20:00:00+05:30")).toContain("20 Jan 2027");
  });

  it("repairs pending seeded events without republishing a moderator rejection", async () => {
    await ensureVguEvents(sql);
    await sql("update events set approval_status = 'rejected' where id = 'evt-convocation'");
    await sql("update events set approval_status = 'pending' where id = 'evt-unifest'");
    await ensureVguEvents(sql);
    const rows = await sql<{ id: string; approval_status: string }>(
      "select id, approval_status from events where id in ('evt-convocation', 'evt-unifest')",
    );
    expect(rows.find((row) => row.id === "evt-convocation")?.approval_status).toBe("rejected");
    expect(rows.find((row) => row.id === "evt-unifest")?.approval_status).toBe("approved");
    await sql("update events set approval_status = 'approved' where id = 'evt-convocation'");
  });
});
