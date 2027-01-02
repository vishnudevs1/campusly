import { z } from "zod";

export const CAMPUS_TZ = "Asia/Kolkata";

export const monthParamSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const CALENDAR_KINDS = ["event", "deadline", "reminder", "form", "notice"] as const;
export type CalendarItemKind = (typeof CALENDAR_KINDS)[number];

export type CalendarItem = {
  id: string;
  kind: CalendarItemKind;
  title: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  href: string;
  meta: string;
  rsvpStatus: string | null;
};

export type MonthDay = {
  ymd: string;
  inMonth: boolean;
  day: number;
};

const WEEKDAY_MON0: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export function ymdInZone(iso: string | Date, timeZone = CAMPUS_TZ): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function todayYmd(now = new Date(), timeZone = CAMPUS_TZ): string {
  return ymdInZone(now, timeZone);
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseMonthParam(raw: string | undefined, now = new Date()): { year: number; month: number } {
  const parsed = monthParamSchema.safeParse(raw);
  if (parsed.success) {
    const year = Number(parsed.data.slice(0, 4));
    const month = Number(parsed.data.slice(5, 7));
    if (year >= 2000 && year <= 2100) return { year, month };
  }
  const ymd = todayYmd(now);
  return { year: Number(ymd.slice(0, 4)), month: Number(ymd.slice(5, 7)) };
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

export function istMidnight(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+05:30`);
}

export function addDaysYmd(ymd: string, days: number): string {
  return ymdInZone(new Date(istMidnight(ymd).getTime() + days * 86_400_000 + 12 * 3_600_000));
}

export function weekdayMonday0(ymd: string): number {
  const label = new Intl.DateTimeFormat("en-US", { timeZone: CAMPUS_TZ, weekday: "short" }).format(
    new Date(`${ymd}T12:00:00+05:30`),
  );
  return WEEKDAY_MON0[label] ?? 0;
}

export function monthBounds(year: number, month: number) {
  const startYmd = `${monthKey(year, month)}-01`;
  const next = shiftMonth(year, month, 1);
  const endYmd = `${monthKey(next.year, next.month)}-01`;
  return {
    startYmd,
    endYmd,
    startIso: istMidnight(startYmd).toISOString(),
    endIso: istMidnight(endYmd).toISOString(),
  };
}

export function buildMonthGrid(year: number, month: number) {
  const bounds = monthBounds(year, month);
  const lead = weekdayMonday0(bounds.startYmd);
  const gridStart = addDaysYmd(bounds.startYmd, -lead);
  const days: MonthDay[] = [];
  for (let i = 0; i < 42; i += 1) {
    const ymd = addDaysYmd(gridStart, i);
    days.push({
      ymd,
      inMonth: ymd.startsWith(monthKey(year, month)),
      day: Number(ymd.slice(8, 10)),
    });
  }
  if (days.slice(35).every((day) => !day.inMonth)) days.length = 35;
  const last = days[days.length - 1]!.ymd;
  const gridEnd = addDaysYmd(last, 1);
  return {
    days,
    gridStart,
    gridEnd,
    rangeStartIso: istMidnight(gridStart).toISOString(),
    rangeEndIso: istMidnight(gridEnd).toISOString(),
    ...bounds,
  };
}

export function itemStartYmd(item: Pick<CalendarItem, "startsAt">): string {
  return ymdInZone(item.startsAt);
}

export function itemEndYmd(item: Pick<CalendarItem, "startsAt" | "endsAt">): string {
  const start = itemStartYmd(item);
  if (!item.endsAt) return start;
  const endInstant = new Date(item.endsAt);
  if (Number.isNaN(endInstant.getTime())) return start;
  const endYmd = ymdInZone(endInstant);
  if (endInstant.getTime() === istMidnight(endYmd).getTime() && endYmd !== start) {
    return addDaysYmd(endYmd, -1);
  }
  return endYmd < start ? start : endYmd;
}

export function itemCoversDay(item: Pick<CalendarItem, "startsAt" | "endsAt">, ymd: string): boolean {
  return ymd >= itemStartYmd(item) && ymd <= itemEndYmd(item);
}

export function groupItemsByDay(items: CalendarItem[], days: string[]): Map<string, CalendarItem[]> {
  const grouped = new Map<string, CalendarItem[]>();
  for (const day of days) grouped.set(day, []);
  for (const item of items) {
    const start = itemStartYmd(item);
    const end = itemEndYmd(item);
    for (const day of days) {
      if (day >= start && day <= end) grouped.get(day)!.push(item);
    }
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  }
  return grouped;
}

function partsOf(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-US", { ...options, timeZone: CAMPUS_TZ }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function formatMonthTitle(year: number, month: number): string {
  const date = new Date(`${monthKey(year, month)}-01T12:00:00+05:30`);
  const parts = partsOf(date, { month: "long", year: "numeric" });
  return `${parts.month} ${parts.year}`;
}

export function formatDayHeading(ymd: string): string {
  const date = new Date(`${ymd}T12:00:00+05:30`);
  const parts = partsOf(date, { weekday: "long", day: "numeric", month: "short" });
  return `${parts.weekday}, ${parts.day} ${parts.month}`;
}

export function formatItemTime(item: Pick<CalendarItem, "startsAt" | "allDay">): string {
  if (item.allDay) return "All day";
  const parts = partsOf(new Date(item.startsAt), { hour: "numeric", minute: "2-digit", hour12: true });
  return `${parts.hour}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`;
}

export function kindLabel(kind: CalendarItemKind): string {
  if (kind === "event") return "Event";
  if (kind === "deadline") return "Deadline";
  if (kind === "reminder") return "Reminder";
  if (kind === "form") return "Form";
  return "Notice";
}

export function monthIcs(items: CalendarItem[], stamp = new Date()): string {
  const stampValue = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const stampAt = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const events = items
    .map((item) => {
      const end = item.endsAt ?? new Date(new Date(item.startsAt).getTime() + 60 * 60 * 1000).toISOString();
      return [
        "BEGIN:VEVENT",
        `UID:${item.kind}-${item.id}@campusly`,
        `DTSTAMP:${stampValue}`,
        `DTSTART:${stampAt(item.startsAt)}`,
        `DTEND:${stampAt(end)}`,
        `SUMMARY:${item.title.replace(/\n/g, " ")}`,
        `DESCRIPTION:${kindLabel(item.kind)}`,
        "END:VEVENT",
      ].join("\r\n");
    })
    .join("\r\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Campusly//Month//EN", events, "END:VCALENDAR", ""].join("\r\n");
}
