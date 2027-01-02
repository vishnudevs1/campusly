export type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const MONTH_NAMES = MONTHS;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toInputValue(parts: DateParts): string {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function toParts(value: string | null | undefined): DateParts | null {
  if (!value) return null;
  const raw = value.trim();
  const local = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (local && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const parts = {
      year: Number(local[1]),
      month: Number(local[2]),
      day: Number(local[3]),
      hour: Number(local[4]),
      minute: Number(local[5]),
    };
    if (parts.month >= 1 && parts.month <= 12 && parts.day >= 1 && parts.day <= 31 && parts.hour <= 23 && parts.minute <= 59) {
      return parts;
    }
    return null;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const ist = new Date(parsed.getTime() + 330 * 60_000);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

export function normalizeInitial(value: string | null | undefined): string | null {
  const parts = toParts(value);
  return parts ? toInputValue(parts) : null;
}

export function istNow(): DateParts {
  const ist = new Date(Date.now() + 330 * 60_000);
  return {
    year: ist.getUTCFullYear(),
    month: ist.getUTCMonth() + 1,
    day: ist.getUTCDate(),
    hour: ist.getUTCHours(),
    minute: ist.getUTCMinutes(),
  };
}

function addDays(parts: DateParts, days: number): DateParts {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: parts.hour,
    minute: parts.minute,
  };
}

function weekdayOf(parts: Pick<DateParts, "year" | "month" | "day">): number {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function presetValue(): string {
  const now = istNow();
  if (now.hour < 18) return toInputValue({ ...now, hour: 18, minute: 0 });
  const tomorrow = addDays(now, 1);
  return toInputValue({ ...tomorrow, hour: 9, minute: 0 });
}

export function quickPicks(): Array<{ label: string; value: string }> {
  const now = istNow();
  const today = toInputValue({ ...now, hour: 18, minute: 0 });
  const tomorrow = toInputValue({ ...addDays(now, 1), hour: 9, minute: 0 });
  const untilMonday = (8 - weekdayOf(now)) % 7 || 7;
  const monday = toInputValue({ ...addDays(now, untilMonday), hour: 9, minute: 0 });
  const nextWeek = toInputValue({ ...addDays(now, 7), hour: 18, minute: 0 });
  return [
    { label: "Today 6 PM", value: today },
    { label: "Tomorrow 9 AM", value: tomorrow },
    { label: "Next Monday 9 AM", value: monday },
    { label: "In a week", value: nextWeek },
  ];
}

export function friendlyLabel(value: string | null | undefined): string {
  const parts = toParts(value) ?? toParts(presetValue());
  if (!parts) return "Pick a date and time";
  const weekday = WEEKDAYS[weekdayOf(parts)];
  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  const suffix = parts.hour >= 12 ? "PM" : "AM";
  return `${weekday}, ${parts.day} ${SHORT_MONTHS[parts.month - 1]} · ${hour12}:${pad(parts.minute)} ${suffix}`;
}

export function calendarCells(year: number, month: number): Array<{ day: number; date: string } | null> {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<{ day: number; date: string } | null> = Array.from({ length: 42 }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells[firstWeekday + day - 1] = {
      day,
      date: `${year}-${pad(month)}-${pad(day)}`,
    };
  }
  return cells;
}

export function formatTime(parts: Pick<DateParts, "hour" | "minute">): string {
  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${hour12}:${pad(parts.minute)} ${parts.hour >= 12 ? "PM" : "AM"}`;
}
