import { describe, expect, it } from "vitest";
import {
  calendarCells,
  friendlyLabel,
  normalizeInitial,
  quickPicks,
  toInputValue,
  toParts,
} from "@/lib/date-picker";

describe("date picker helpers", () => {
  it("keeps local datetime strings and converts zoned timestamps to IST", () => {
    expect(toParts("2027-02-10T10:30")).toEqual({ year: 2027, month: 2, day: 10, hour: 10, minute: 30 });
    expect(normalizeInitial("2027-02-10T17:00:00+05:30")).toBe("2027-02-10T17:00");
    expect(normalizeInitial("2027-02-10T11:30:00.000Z")).toBe("2027-02-10T17:00");
    expect(normalizeInitial("not a date")).toBeNull();
    expect(toInputValue({ year: 2027, month: 1, day: 4, hour: 18, minute: 0 })).toBe("2027-01-04T18:00");
  });

  it("formats a friendly label and offers quick picks", () => {
    expect(friendlyLabel("2027-01-04T18:00")).toBe("Mon, 4 Jan · 6:00 PM");
    expect(friendlyLabel("2027-01-04T09:05")).toBe("Mon, 4 Jan · 9:05 AM");
    const picks = quickPicks();
    expect(picks.map((pick) => pick.label)).toEqual(["Today 6 PM", "Tomorrow 9 AM", "Next Monday 9 AM", "In a week"]);
    for (const pick of picks) expect(pick.value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("lays out a month grid starting on Sunday", () => {
    const cells = calendarCells(2027, 2);
    expect(cells).toHaveLength(42);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toEqual({ day: 1, date: "2027-02-01" });
    expect(cells[28]).toEqual({ day: 28, date: "2027-02-28" });
    expect(cells[29]).toBeNull();
  });
});
