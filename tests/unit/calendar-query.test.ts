import { describe, expect, it } from "vitest";
import { buildMonthGrid } from "@/lib/calendar-month";
import { loadMonthItems } from "@/lib/calendar-query";
import { sql } from "@/lib/db";

describe("calendar month query", () => {
  it("loads approved January events and registration deadlines in one range", async () => {
    const users = await sql<{ id: string }>("select id from users where email = $1", ["vishnu.kumar@vgu.ac.in"]);
    const userId = users[0]?.id ?? "u-vishnu";
    const grid = buildMonthGrid(2027, 1);
    const items = await loadMonthItems(userId, grid.rangeStartIso, grid.rangeEndIso);
    expect(items.some((item) => item.id === "evt-convocation" && item.kind === "event")).toBe(true);
    expect(items.some((item) => item.id === "evt-unifest" && item.kind === "event")).toBe(true);
    expect(items.some((item) => item.id === "dl-codered-hack-reg" && item.kind === "deadline")).toBe(true);
    expect(items.some((item) => item.id === "dl-dsa" && item.kind === "deadline")).toBe(true);
    expect(items.every((item) => item.kind !== "event" || item.href.startsWith("/events/"))).toBe(true);
  });

  it("does not include pending or rejected events", async () => {
    await sql("update events set approval_status = 'rejected' where id = 'evt-convocation'");
    const grid = buildMonthGrid(2027, 1);
    const items = await loadMonthItems("u-vishnu", grid.rangeStartIso, grid.rangeEndIso);
    expect(items.some((item) => item.id === "evt-convocation")).toBe(false);
    await sql("update events set approval_status = 'approved' where id = 'evt-convocation'");
  });
});
