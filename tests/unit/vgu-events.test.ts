import { describe, expect, it } from "vitest";
import { formatEventSpan } from "@/lib/format";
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
});
