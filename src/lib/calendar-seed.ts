import { readFile } from "node:fs/promises";
import path from "node:path";
import { categoryForTitle, isImportantRow } from "./calendar-parse";
import { contentHash, simhash } from "./notice-extract";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export const CALENDAR_SOURCE_URL = "https://vgu.ac.in/assets/documents/footer/academic-calendar-2nd-year-onwards.pdf";
export const CALENDAR_NOTICE_REF = "VGU/2026-27/163";
export const CALENDAR_NOTICE_DATE = "13 Jul 2026";
export const CALENDAR_LABEL = "From VGU academic calendar 2026–27";
export const CALENDAR_NOTE =
  "The academic calendar is indicative. Later circulars override it; a newer notice with the same title supersedes this row.";

function groupKey(type: string, title: string) {
  const category = categoryForTitle(title, type);
  if (category === "exam") return "Exams";
  if (category === "fee") return "Fees";
  if (category === "deadline") return "Assignments/Quizzes";
  if (category === "holiday") return "Holidays";
  return "Campus events";
}

export async function ensureAcademicCalendar(query: Query) {
  const csv = await readFile(path.join(process.cwd(), "seed/vgu-academic-calendar-2026-27-2ndyear-even.csv"), "utf8");
  const lines = csv.trim().split(/\n/).slice(1);
  for (const [index, line] of lines.entries()) {
    const [dateStart, dateEnd, approx, type, ...rest] = line.split(",");
    const title = rest.join(",").trim();
    if (!dateStart || !title) continue;
    const category = categoryForTitle(title, type);
    const precision = approx ? "week" : dateStart === dateEnd ? "day" : "week";
    const id = `ntc-cal-${index + 1}`;
    const hash = contentHash(`${title}|${dateStart}|${approx}|${type}`);
    await query(
      `insert into notices
        (id, author_id, origin, source_url, raw_text, title, summary, audience, dates, deadline, category,
         content_hash, simhash, status, date_start, date_end, date_precision, tentative, approx_label,
         calendar_label, group_key, important, low_confidence)
       values ($1,'u-alok','website',$2,$3,$4,$5,'2nd year onwards',$6::jsonb,$7,$8,$9,$10,'draft',$11,$12,$13,false,$14,$15,$16,$17,$18)
       on conflict (id) do update set
         title = excluded.title,
         summary = excluded.summary,
         dates = excluded.dates,
         deadline = excluded.deadline,
         category = excluded.category,
         content_hash = excluded.content_hash,
         simhash = excluded.simhash,
         date_start = excluded.date_start,
         date_end = excluded.date_end,
         date_precision = excluded.date_precision,
         approx_label = excluded.approx_label,
         group_key = excluded.group_key,
         important = excluded.important,
         low_confidence = excluded.low_confidence`,
      [
        id,
        CALENDAR_SOURCE_URL,
        `${CALENDAR_LABEL}. Notice ${CALENDAR_NOTICE_REF}, ${CALENDAR_NOTICE_DATE}. ${CALENDAR_NOTE}`,
        title,
        `${CALENDAR_LABEL}. ${approx || dateStart}. ${CALENDAR_NOTE}`,
        JSON.stringify([approx || dateStart]),
        `${dateEnd}T23:59:00+05:30`,
        category === "academic" ? "general" : category,
        hash,
        simhash(title),
        dateStart,
        dateEnd,
        precision,
        approx || null,
        CALENDAR_LABEL,
        groupKey(type || "", title),
        isImportantRow(title, category),
        approx ? ["deadline", "dates"] : [],
      ],
    );
  }
}
