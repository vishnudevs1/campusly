const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

export type CalendarRow = {
  title: string;
  dateStart: string;
  dateEnd: string;
  precision: "day" | "week" | "month";
  tentative: boolean;
  approxLabel: string;
  category: "exam" | "fee" | "event" | "holiday" | "deadline" | "academic" | "general";
  important: boolean;
};

export function categoryForTitle(title: string, type?: string): CalendarRow["category"] {
  const value = `${type ?? ""} ${title}`.toLowerCase();
  if (type === "holiday" || /holiday/.test(value)) return "holiday";
  if (type === "exam" || /exam|mid term|quiz|class test/.test(value)) return "exam";
  if (type === "deadline" || /last date|assignment|fee/.test(value)) return /fee/.test(value) ? "fee" : "deadline";
  if (/fee/.test(value)) return "fee";
  if (type === "academic") return "academic";
  if (type === "event") return "event";
  return "general";
}

export function isImportantRow(title: string, category: string) {
  return (
    category === "exam" ||
    category === "fee" ||
    category === "deadline" ||
    /commencement|mid term|assignment|quiz|end term|fee/i.test(title)
  );
}

function iso(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

export function parseApproxDate(text: string, year = 2027): Pick<CalendarRow, "dateStart" | "dateEnd" | "precision" | "tentative" | "approxLabel"> | null {
  const raw = text.trim();
  const tentative = /tentative/i.test(raw);
  const week = raw.match(/(?:(\d)(?:st|nd|rd|th)|last)\s+week\s+of\s+([A-Za-z]+)/i);
  if (week) {
    const month = MONTHS[(week[2] ?? "").toLowerCase()];
    if (month === undefined) return null;
    const last = /last/i.test(week[0]);
    const index = last ? 4 : Number(week[1] || 1);
    const startDay = last ? 22 : (index - 1) * 7 + 1;
    const endDay = last ? new Date(Date.UTC(year, month + 1, 0)).getUTCDate() : Math.min(startDay + 6, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    return {
      dateStart: iso(year, month, startDay),
      dateEnd: iso(year, month, endDay),
      precision: "week",
      tentative,
      approxLabel: raw,
    };
  }
  const monthOnly = raw.match(/^(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s*\(Tentative\))?$/i);
  if (monthOnly) {
    const month = MONTHS[monthOnly[1]!.toLowerCase()];
    if (month === undefined) return null;
    const endDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return {
      dateStart: iso(year, month, 1),
      dateEnd: iso(year, month, endDay),
      precision: "month",
      tentative: true,
      approxLabel: raw,
    };
  }
  return null;
}

export function parseCalendarRows(text: string, year = 2027): CalendarRow[] {
  const rows: CalendarRow[] = [];
  const lines = text.split(/\n+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const line of lines) {
    const fee = line.match(/(\d{1,2})(?:st|nd|rd|th)?\s+Dec(?:ember)?\s+\w+\s+(.+fee.+)/i);
    if (fee) {
      rows.push({
        title: fee[2]!.trim(),
        dateStart: `${year === 2027 ? 2026 : year}-12-${String(fee[1]).padStart(2, "0")}`,
        dateEnd: `${year === 2027 ? 2026 : year}-12-${String(fee[1]).padStart(2, "0")}`,
        precision: "day",
        tentative: false,
        approxLabel: "",
        category: "fee",
        important: true,
      });
      continue;
    }
    const week = line.match(/((?:\d(?:st|nd|rd|th)|last)\s+week\s+of\s+[A-Za-z]+)\s+(.+)/i);
    if (week) {
      const parsed = parseApproxDate(week[1]!, year);
      if (!parsed) continue;
      const category = categoryForTitle(week[2]!);
      rows.push({ title: week[2]!.trim(), ...parsed, category, important: isImportantRow(week[2]!, category) });
      continue;
    }
    const day = line.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(?:\w+\s+)?(.+)/i);
    if (day) {
      const month = MONTHS[day[2]!.toLowerCase().slice(0, 3)];
      if (month === undefined) continue;
      const title = day[3]!.trim();
      const category = categoryForTitle(title);
      const date = iso(month === 11 && year === 2027 ? 2026 : year, month, Number(day[1]));
      rows.push({
        title,
        dateStart: date,
        dateEnd: date,
        precision: "day",
        tentative: /tentative/i.test(title),
        approxLabel: "",
        category,
        important: isImportantRow(title, category),
      });
    }
  }
  return rows;
}

export function weekChip(label: string, start: string) {
  if (/tentative/i.test(label)) return "Tentative";
  if (label) {
    const date = new Date(`${start}T00:00:00+05:30`);
    return `Week of ${date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`;
  }
  return "";
}
