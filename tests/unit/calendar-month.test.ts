import { describe, expect, it } from "vitest";
import {
  addDaysYmd,
  buildMonthGrid,
  groupItemsByDay,
  itemCoversDay,
  itemEndYmd,
  formatDayHeading,
  formatItemTime,
  formatMonthTitle,
  monthBounds,
  parseMonthParam,
  shiftMonth,
  todayYmd,
  weekdayMonday0,
  ymdInZone,
  type CalendarItem,
} from "@/lib/calendar-month";

function item(partial: Partial<CalendarItem> & Pick<CalendarItem, "id" | "startsAt">): CalendarItem {
  return {
    kind: "event",
    title: partial.title ?? partial.id,
    endsAt: null,
    allDay: false,
    href: `/events/${partial.id}`,
    meta: "",
    rsvpStatus: null,
    ...partial,
  };
}

describe("calendar month range", () => {
  it("uses Asia/Kolkata for day keys around UTC midnight", () => {
    expect(ymdInZone("2026-12-31T18:29:00.000Z")).toBe("2026-12-31");
    expect(ymdInZone("2026-12-31T18:30:00.000Z")).toBe("2027-01-01");
    expect(todayYmd(new Date("2026-12-31T20:00:00.000Z"))).toBe("2027-01-01");
  });

  it("builds IST month bounds that do not leak the next UTC morning", () => {
    const december = monthBounds(2026, 12);
    expect(december.startIso).toBe("2026-11-30T18:30:00.000Z");
    expect(december.endIso).toBe("2026-12-31T18:30:00.000Z");
    const january = monthBounds(2027, 1);
    expect(january.startYmd).toBe("2027-01-01");
    expect(january.endYmd).toBe("2027-02-01");
  });

  it("starts the week on Monday and pads adjacent months", () => {
    expect(weekdayMonday0("2026-12-01")).toBe(1);
    const grid = buildMonthGrid(2026, 12);
    expect(grid.days[0]?.ymd).toBe("2026-11-30");
    expect(grid.days[0]?.inMonth).toBe(false);
    expect(grid.days.find((day) => day.ymd === "2026-12-01")?.inMonth).toBe(true);
    expect(grid.gridStart).toBe("2026-11-30");
    expect(grid.rangeStartIso).toBe("2026-11-29T18:30:00.000Z");
  });

  it("parses month params and falls back to the current IST month", () => {
    expect(parseMonthParam("2027-01")).toEqual({ year: 2027, month: 1 });
    expect(parseMonthParam("2027-13", new Date("2026-12-31T10:00:00+05:30"))).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addDaysYmd("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("calendar grouping", () => {
  it("places a late-evening IST event on the IST day, not the UTC day", () => {
    const late = item({ id: "late", startsAt: "2026-12-31T20:00:00+05:30" });
    expect(itemCoversDay(late, "2026-12-31")).toBe(true);
    expect(itemCoversDay(late, "2027-01-01")).toBe(false);
  });

  it("spreads multi-day events across every covered IST day", () => {
    const fest = item({
      id: "unifest",
      title: "UNIFEST",
      startsAt: "2027-01-16T09:00:00+05:30",
      endsAt: "2027-01-20T20:00:00+05:30",
    });
    expect(itemEndYmd(fest)).toBe("2027-01-20");
    const days = ["2027-01-15", "2027-01-16", "2027-01-17", "2027-01-18", "2027-01-19", "2027-01-20", "2027-01-21"];
    const grouped = groupItemsByDay([fest], days);
    expect(grouped.get("2027-01-15")).toEqual([]);
    expect(grouped.get("2027-01-16")?.map((row) => row.id)).toEqual(["unifest"]);
    expect(grouped.get("2027-01-20")?.map((row) => row.id)).toEqual(["unifest"]);
    expect(grouped.get("2027-01-21")).toEqual([]);
  });

  it("treats an exclusive midnight end as the previous day", () => {
    const overnight = item({
      id: "overnight",
      startsAt: "2027-01-16T22:00:00+05:30",
      endsAt: "2027-01-17T00:00:00+05:30",
    });
    expect(itemEndYmd(overnight)).toBe("2027-01-16");
    expect(itemCoversDay(overnight, "2027-01-17")).toBe(false);
  });
});

describe("calendar labels", () => {
  it("formats day headings and times with fixed punctuation across ICU versions", () => {
    expect(formatDayHeading("2026-12-28")).toBe("Monday, 28 Dec");
    expect(formatMonthTitle(2027, 1)).toBe("January 2027");
    expect(formatItemTime(item({ id: "morning", startsAt: "2027-01-12T09:00:00+05:30" }))).toBe("9:00 am");
    expect(
      formatItemTime(item({ id: "allday", startsAt: "2027-01-12T09:00:00+05:30", allDay: true })),
    ).toBe("All day");
  });
});
