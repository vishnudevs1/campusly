import { z } from "zod";

export const DROP_KINDS = [
  "forms",
  "deadlines",
  "notes",
  "snippets",
  "news",
  "notices",
  "events",
  "lost-found",
  "startups",
] as const;
export type DropKind = (typeof DROP_KINDS)[number];
export const DROP_DESTINATIONS = [...DROP_KINDS, "not-sure"] as const;
export type DropDestination = (typeof DROP_DESTINATIONS)[number];

export type DropFieldValue = string | boolean | number | null;
export type DropFields = Record<string, DropFieldValue>;

export type DropDraft = {
  destination: DropDestination;
  bestGuess: DropKind;
  confidence: number;
  title: string;
  sourceUrl: string;
  fields: DropFields;
  reasons: string[];
  assumed: string[];
  classifier: "rules" | "gemini";
};

export type DropSourceInput = {
  text: string;
  sourceUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
};

export const NOTICE_CATEGORY_VALUES = ["exam", "fee", "event", "holiday", "placement", "general"] as const;
export const LOST_FOUND_CATEGORIES = ["ID card", "phone", "keys", "bottle", "bag", "books", "other"] as const;
export const EVENT_CATEGORY_VALUES = ["Hackathons", "Tech", "Cultural", "Workshops", "Study group", "Fest side event", "Meetup"] as const;

const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
const FORM_HOSTS = ["forms.gle", "forms.office.com"];

export function extractUrls(text: string): string[] {
  return [...(text.match(URL_RE) ?? [])].map((url) => url.replace(/[).,;!?]+$/, ""));
}

export function isFormUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (FORM_HOSTS.includes(host)) return true;
    return host === "docs.google.com" && url.pathname.startsWith("/forms");
  } catch {
    return false;
  }
}

export function isPdfUrl(raw: string): boolean {
  try {
    return /\.pdf($|\?)/i.test(new URL(raw).pathname + new URL(raw).search);
  } catch {
    return /\.pdf($|\?)/i.test(raw);
  }
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const MONTH = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function validDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseTime(text: string, anchor?: number): string | undefined {
  const found: Array<{ index: number; time: string }> = [];
  for (const match of text.matchAll(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/gi)) {
    let hour = Number(match[1]);
    const minute = Number(match[2] ?? "0");
    const suffix = match[3]!.toLowerCase();
    if (hour < 1 || hour > 12 || minute > 59) continue;
    if (suffix === "pm" && hour < 12) hour += 12;
    if (suffix === "am" && hour === 12) hour = 0;
    found.push({ index: match.index ?? 0, time: `${pad2(hour)}:${pad2(minute)}` });
  }
  for (const match of text.matchAll(/\b(\d{1,2}):(\d{2})\b/g)) {
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) continue;
    found.push({ index: match.index ?? 0, time: `${pad2(hour)}:${pad2(minute)}` });
  }
  if (found.length === 0) return undefined;
  if (anchor === undefined) return found[0]!.time;
  found.sort((a, b) => Math.abs(a.index - anchor) - Math.abs(b.index - anchor));
  return found[0]!.time;
}

export function extractDateTime(text: string): { date: string; time?: string } | null {
  const candidates: Array<{ index: number; date: string; end: number }> = [];
  const yearNow = new Date().getFullYear();
  const push = (match: RegExpExecArray, date: string | null) => {
    if (date) candidates.push({ index: match.index ?? 0, date, end: (match.index ?? 0) + match[0].length });
  };

  for (const match of text.matchAll(new RegExp(`\\b(\\d{1,2})\\s*[-–—]\\s*(\\d{1,2})\\s+${MONTH},?\\s*(20\\d{2})?`, "gi"))) {
    push(match, validDate(Number(match[4] ?? yearNow), MONTHS[match[3]!.slice(0, 3).toLowerCase()]!, Number(match[1])));
  }
  for (const match of text.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\s*[-–—]\\s*(\\d{1,2}),?\\s*(20\\d{2})?`, "gi"))) {
    push(match, validDate(Number(match[4] ?? yearNow), MONTHS[match[1]!.slice(0, 3).toLowerCase()]!, Number(match[2])));
  }
  for (const match of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH},?\\s*(20\\d{2})?`, "gi"))) {
    push(match, validDate(Number(match[3] ?? yearNow), MONTHS[match[2]!.slice(0, 3).toLowerCase()]!, Number(match[1])));
  }
  for (const match of text.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(20\\d{2})?`, "gi"))) {
    push(match, validDate(Number(match[3] ?? yearNow), MONTHS[match[1]!.slice(0, 3).toLowerCase()]!, Number(match[2])));
  }
  for (const match of text.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g)) {
    push(match, validDate(Number(match[1]), Number(match[2]), Number(match[3])));
  }
  for (const match of text.matchAll(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/g)) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    let year = Number(match[3]);
    if (year < 100) year += 2000;
    if (first > 12 && second <= 12) {
      push(match, validDate(year, second, first));
    } else if (second > 12 && first <= 12) {
      push(match, validDate(year, first, second));
    } else {
      push(match, validDate(year, second, first));
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.index - b.index);
  const first = candidates[0]!;
  const time = parseTime(text, first.index);
  return time ? { date: first.date, time } : { date: first.date };
}

export function localIso(date: string, time = "23:59"): string {
  return `${date}T${time.length === 4 ? `0${time}` : time}:00+05:30`;
}

export function defaultIsoInDays(days: number, time = "18:00"): string {
  const shifted = new Date(Date.now() + days * 86_400_000 + 330 * 60_000);
  return `${shifted.toISOString().slice(0, 10)}T${time}:00+05:30`;
}

export function normalizeDateTimeInput(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return `${raw}:00+05:30`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T23:59:00+05:30`;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(raw)) return `${raw.replace(" ", "T")}:00+05:30`;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function cleanTitleLine(line: string): string {
  return line
    .replace(URL_RE, " ")
    .replace(/^(?:forwarded|fwd)\s*[:\-]\s*/i, "")
    .replace(/\b(?:its|it's)\s+mandatory\b.*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:•*]+|[\s\-–—:•*]+$/g, "")
    .trim();
}

function firstContentLine(text: string): string {
  for (const line of text.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^https?:\/\//i.test(trimmed)) continue;
    return trimmed;
  }
  return "";
}

function titleFromText(text: string, fallback: string): string {
  for (const line of text.split(/\n+/)) {
    const trimmed = line.trim();
    if (!trimmed || /^https?:\/\//i.test(trimmed)) continue;
    const cleaned = cleanTitleLine(trimmed);
    if (cleaned.length >= 3) return cleaned.slice(0, 110);
  }
  return fallback;
}

function hostnameOf(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return String(value);
  return "";
}

function asBool(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return /^(true|1|yes|on)$/i.test(value.trim());
  return fallback;
}

function pickRaw(raw: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = asString(raw[key]);
    if (value) return value;
  }
  return "";
}

function isJunk(text: string, hasUrl: boolean): boolean {
  if (hasUrl) return false;
  const stripped = text.trim();
  if (stripped.length > 28) return false;
  if (/\d/.test(stripped)) return false;
  return /^(?:h+a+h?a*|lol|lmao|ok(?:ay)?|thanks?|thank you|thx|good morning|good night|hi+|hello+|hey+|yep+|yes|no|cool|nice|bruh|yooo+)[\s\S]*$/i.test(
    stripped,
  );
}

const CODE_RE = /```|\b(function|const|let|var|def|class|import|return|console\.log|public static|#include|print\()\b/;
const EVENT_RE =
  /\b(hackathon|fest|workshop|seminar|webinar|concert|meetup|conference|competition|auditions?|open mic|screening|summit|sports day|tournament|event)\b/i;
const VENUE_RE = /\b(auditorium|hall|ground|lawn|campus|venue|room|lab|centre|center|block|@)\b/i;
const NOTICE_RE = /\b(notice|circular|memorandum|office of|all students|informed|regarding|notification)\b/i;
const EXAM_RE = /\b(mid[- ]?sem|end[- ]?sem|examination|exam|timetable|hall ticket|result|viva)\b/i;
const FEE_RE = /\b(fee|fees|tuition|payment|fine)\b/i;
const HOLIDAY_RE = /\b(holiday|closed|vacation|break)\b/i;
const PLACEMENT_RE = /\b(placement|recruit|internship|company visit|drive)\b/i;
const DUE_RE = /\b(due|deadline|last date|last day|submit|submission|assignment|quiz)\b/i;
const LOST_RE = /\b(lost|found|misplaced|dropped)\b/i;
const ITEM_RE =
  /\b(id card|college id|wallet|phone|mobile|keys?|bottle|bag|backpack|umbrella|earphones?|earbuds?|books?|laptop|charger|calculator|watch|jacket|spectacles|glasses)\b/i;

function noticeCategory(lower: string): (typeof NOTICE_CATEGORY_VALUES)[number] {
  if (EXAM_RE.test(lower)) return "exam";
  if (FEE_RE.test(lower)) return "fee";
  if (HOLIDAY_RE.test(lower)) return "holiday";
  if (PLACEMENT_RE.test(lower)) return "placement";
  if (EVENT_RE.test(lower)) return "event";
  return "general";
}

function lostCategory(item: string): (typeof LOST_FOUND_CATEGORIES)[number] {
  const lower = item.toLowerCase();
  if (/id card|college id/.test(lower)) return "ID card";
  if (/phone|mobile/.test(lower)) return "phone";
  if (/keys?/.test(lower)) return "keys";
  if (/bottle/.test(lower)) return "bottle";
  if (/bag|backpack/.test(lower)) return "bag";
  if (/books?/.test(lower)) return "books";
  return "other";
}

function eventCategory(lower: string): (typeof EVENT_CATEGORY_VALUES)[number] {
  if (/hackathon|coding|ctf|code red/.test(lower)) return "Hackathons";
  if (/workshop|bootcamp|training|seminar/.test(lower)) return "Workshops";
  if (/cultural|fest|concert|dance|music|drama|open mic|unifest/.test(lower)) return "Cultural";
  if (/meetup|networking|mixer/.test(lower)) return "Meetup";
  if (/tech|ai|web3|blockchain|robotics/.test(lower)) return "Tech";
  return "Tech";
}

function formFields(input: DropSourceInput, raw: Record<string, unknown>): DropFields {
  const combined = [input.text, input.metaTitle, input.metaDescription].filter(Boolean).join("\n");
  const urls = [...extractUrls(input.text), ...(input.sourceUrl ? [input.sourceUrl] : [])];
  const url = pickRaw(raw, "url") || urls.find(isFormUrl) || urls[0] || "";
  const lower = combined.toLowerCase();
  const mandatory = raw.mandatory !== undefined ? asBool(raw.mandatory) : /mandatory|compulsory|must[- ]fill|everyone must/.test(lower);
  const extractedDate = extractDateTime(combined);
  const rawDeadline = normalizeDateTimeInput(pickRaw(raw, "deadline", "dueAt"));
  const deadline =
    rawDeadline ||
    (extractedDate ? localIso(extractedDate.date, extractedDate.time ?? "18:00") : defaultIsoInDays(7));
  const defaultNote = mandatory ? (/\ball\b/.test(lower) ? "Mandatory for all students" : "Mandatory") : "";
  return {
    url,
    deadline,
    note: pickRaw(raw, "note") || defaultNote,
    audience: pickRaw(raw, "audience") === "batch" ? "batch" : "everyone",
    mandatory,
  };
}

function deadlineFields(input: DropSourceInput, raw: Record<string, unknown>): { fields: DropFields; assumed: string[] } {
  const combined = input.text;
  const extracted = extractDateTime(combined);
  const lower = combined.toLowerCase();
  const rawDue = normalizeDateTimeInput(pickRaw(raw, "dueAt", "deadline"));
  const assumed: string[] = [];
  const dueAt = rawDue || (extracted ? localIso(extracted.date, extracted.time ?? "23:59") : defaultIsoInDays(7));
  if (!rawDue && !extracted) assumed.push("dueAt");
  const kind = /exam|mid[- ]?sem|end[- ]?sem|viva/.test(lower) ? "exam" : "assignment";
  return {
    fields: {
      dueAt,
      kind: pickRaw(raw, "kind") || kind,
      subject: pickRaw(raw, "subject"),
    },
    assumed,
  };
}

function noteFields(input: DropSourceInput, raw: Record<string, unknown>): DropFields {
  const text = input.text.trim();
  const lower = text.toLowerCase();
  const unitMatch = lower.match(/\bunit\s*(\d+)/);
  return {
    body: pickRaw(raw, "body") || text,
    subject: pickRaw(raw, "subject"),
    unit: pickRaw(raw, "unit") || (unitMatch ? `Unit ${unitMatch[1]}` : ""),
    branch: pickRaw(raw, "branch"),
    semester: pickRaw(raw, "semester"),
  };
}

function snippetLanguage(code: string, combined: string): string {
  const fence = combined.match(/```(\w+)/);
  if (fence) {
    const lang = fence[1]!.toLowerCase();
    if (lang === "py") return "Python";
    if (lang === "ts") return "TypeScript";
    if (lang === "js") return "JavaScript";
    if (lang === "cpp" || lang === "c++") return "C++";
    if (lang) return lang.charAt(0).toUpperCase() + lang.slice(1);
  }
  const lower = combined.toLowerCase();
  if (/\bdef\b|\bprint\(/.test(lower)) return "Python";
  if (/\bconsole\.log\b|\bfunction\b/.test(lower)) return "JavaScript";
  if (/\bselect\b|\binsert\s+into\b/.test(lower)) return "SQL";
  if (/#include|std::/.test(combined)) return "C++";
  if (/\bpublic static\b/.test(lower)) return "Java";
  return "TypeScript";
}

function snippetFields(input: DropSourceInput, raw: Record<string, unknown>): DropFields {
  const combined = input.text;
  const fence = combined.match(/```[\w+-]*\n?([\s\S]*?)```/);
  const code = pickRaw(raw, "code") || (fence ? fence[1]!.trim() : combined.trim());
  return {
    language: pickRaw(raw, "language") || snippetLanguage(code, combined),
    code,
    description: pickRaw(raw, "description"),
  };
}

function newsFields(input: DropSourceInput, raw: Record<string, unknown>): DropFields {
  const combined = [input.text, input.metaDescription].filter(Boolean).join("\n");
  const lower = combined.toLowerCase();
  const url = pickRaw(raw, "url") || input.sourceUrl || extractUrls(input.text)[0] || "";
  const categoryRaw = pickRaw(raw, "category");
  const category = ["Campus", "Tech", "Placements"].find((value) => value.toLowerCase() === categoryRaw.toLowerCase()) ||
    (/placement|intern|job|hiring/.test(lower) ? "Placements" : /ai|tech|coding|startup|launch/.test(lower) ? "Tech" : "Campus");
  const stripped = input.text.replace(URL_RE, " ").replace(/\s+/g, " ").trim();
  const summary = pickRaw(raw, "summary") || input.metaDescription || stripped.slice(0, 240);
  return { url, summary, category };
}

function noticeFields(input: DropSourceInput, raw: Record<string, unknown>): { fields: DropFields; assumed: string[] } {
  const combined = input.text;
  const lower = combined.toLowerCase();
  const extracted = extractDateTime(combined);
  const rawDeadline = normalizeDateTimeInput(pickRaw(raw, "deadline"));
  const assumed: string[] = [];
  const deadline = rawDeadline || (extracted ? localIso(extracted.date, extracted.time ?? "23:59") : null);
  if (!rawDeadline && !extracted && (EXAM_RE.test(lower) || FEE_RE.test(lower))) assumed.push("deadline");
  const categoryRaw = pickRaw(raw, "category").toLowerCase();
  const category = (NOTICE_CATEGORY_VALUES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : noticeCategory(lower);
  const summary =
    pickRaw(raw, "summary") ||
    input.text.replace(/\n+/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
  return {
    fields: {
      summary,
      category,
      deadline,
      department: pickRaw(raw, "department"),
      audience: pickRaw(raw, "audience") || (/all students|everyone/i.test(combined) ? "All students" : ""),
    },
    assumed,
  };
}

function eventFields(input: DropSourceInput, raw: Record<string, unknown>): { fields: DropFields; assumed: string[] } {
  const combined = input.text;
  const lower = combined.toLowerCase();
  const extracted = extractDateTime(combined);
  const rawStart = normalizeDateTimeInput(pickRaw(raw, "startsAt", "deadline"));
  const assumed: string[] = [];
  const startsAt = rawStart || (extracted ? localIso(extracted.date, extracted.time ?? "10:00") : defaultIsoInDays(7, "10:00"));
  if (!rawStart && !extracted) assumed.push("startsAt");
  const placeMatch =
    combined.match(/(?:venue|location|place)\s*[:\-]\s*([^\n.,]{2,60})/i) ||
    combined.match(/\b(?:at|in|@)\s+([A-Z][\w &',.-]{2,60}?)(?=[.,!\n]|$)/);
  const place = pickRaw(raw, "place") || placeMatch?.[1]?.trim() || "Campus";
  const categoryRaw = pickRaw(raw, "category");
  const category = (EVENT_CATEGORY_VALUES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : eventCategory(lower);
  return {
    fields: {
      startsAt,
      place,
      description: pickRaw(raw, "description") || combined.trim(),
      category,
    },
    assumed,
  };
}

function lostFoundFields(input: DropSourceInput, raw: Record<string, unknown>): { fields: DropFields; assumed: string[] } {
  const combined = input.text;
  const lower = combined.toLowerCase();
  const rawItem = pickRaw(raw, "item");
  const itemMatch = combined.match(ITEM_RE);
  const item = rawItem || (itemMatch ? itemMatch[0] : titleFromText(combined, "Item"));
  const kindRaw = pickRaw(raw, "kind").toLowerCase();
  const kind = kindRaw === "lost" || kindRaw === "found" ? kindRaw : /\bfound\b/.test(lower) && !/\blost\b/.test(lower) ? "found" : "lost";
  const categoryRaw = pickRaw(raw, "category");
  const category = (LOST_FOUND_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : lostCategory(item);
  const placeMatch =
    combined.match(/(?:location|place|where)\s*[:\-]\s*([^\n.,]{2,60})/i) ||
    combined.match(/\b(?:at|in|near|outside|inside)\s+(?:the\s+)?([A-Za-z][\w &',.-]{2,50}?)(?=[.,!\n]|$)/i);
  const rawPlace = placeMatch?.[1]?.trim().replace(/\s+(?:this|that|yesterday|today|last|in\s+the)\b.*$/i, "");
  const collectMatch =
    combined.match(/(?:collect|pick\s*up|drop|hand(?:ing)? over|available)\s*(?:at|from|in)?\s*([^\n.,]{3,60})/i) ||
    combined.match(/(?:collect\s+from|collect\s+at)\s*[:\-]?\s*([^\n.,]{3,60})/i);
  const extracted = extractDateTime(combined);
  const assumed: string[] = [];
  const happenedAt = normalizeDateTimeInput(pickRaw(raw, "happenedAt")) || (extracted ? localIso(extracted.date, extracted.time ?? "12:00") : new Date().toISOString());
  if (!pickRaw(raw, "happenedAt") && !extracted) assumed.push("happenedAt");
  return {
    fields: {
      kind,
      item,
      category,
      place: pickRaw(raw, "place") || rawPlace || "Campus",
      happenedAt,
      collectAt: pickRaw(raw, "collectAt") || collectMatch?.[1]?.trim() || "Lost & Found desk",
      question: pickRaw(raw, "question"),
    },
    assumed,
  };
}

function startupFields(input: DropSourceInput, title: string, raw: Record<string, unknown>): DropFields {
  const text = input.text.trim();
  const firstLine = title || titleFromText(text, "Campus startup");
  return {
    name: pickRaw(raw, "name") || firstLine,
    oneLiner: pickRaw(raw, "oneLiner") || firstLine.slice(0, 90),
    description: pickRaw(raw, "description", "body") || text.slice(0, 2000),
    stage: pickRaw(raw, "stage") || "Idea",
    category: pickRaw(raw, "category") || "Campus",
    website: pickRaw(raw, "website", "url"),
    contact: pickRaw(raw, "contact"),
    founders: pickRaw(raw, "founders"),
    hiring: asBool(raw.hiring),
  };
}

function eventTitle(text: string): string {
  const line = firstContentLine(text);
  const cleaned = cleanTitleLine(line);
  const cut = cleaned.split(/\s+[—–|]\s+|\s+-\s+|:\s+|\s+@\s+/)[0]?.trim() ?? cleaned;
  const withoutDate = cut.replace(new RegExp(`\\b(?:on\\s+)?(?:\\d{1,2}\\s+)?${MONTH}\\s+\\d{1,2}.*$`, "i"), "").trim();
  const base = (withoutDate.length >= 4 ? withoutDate : cut) || cleaned;
  return base.slice(0, 110) || "Campus event";
}

function formTitle(text: string): string {
  const base = titleFromText(text, "Campus form");
  return base.replace(/\s+/g, " ").slice(0, 110) || "Campus form";
}

function newsTitle(input: DropSourceInput): string {
  return (
    input.metaTitle ||
    titleFromText(input.text, hostnameOf(input.sourceUrl ?? "") || "Campus news").slice(0, 110)
  );
}

function notSureDraft(input: DropSourceInput, sourceUrl: string, bestGuess: DropKind, confidence: number, reason: string): DropDraft {
  return {
    destination: "not-sure",
    bestGuess,
    confidence,
    title: titleFromText(input.text, input.metaTitle || "Untitled drop"),
    sourceUrl,
    fields: {},
    reasons: [reason],
    assumed: [],
    classifier: "rules",
  };
}

export function rulesClassify(input: DropSourceInput): DropDraft {
  const rawText = (input.text ?? "").trim();
  const combined = [rawText, input.metaTitle, input.metaDescription].filter(Boolean).join("\n");
  const urls = extractUrls(rawText);
  const sourceUrl = (input.sourceUrl || urls[0] || "").trim();
  const lower = combined.toLowerCase();
  const formUrl = [sourceUrl, ...urls].find(isFormUrl);

  if (formUrl) {
    const title = formTitle(rawText || input.metaTitle || "");
    const fields = formFields({ ...input, sourceUrl: formUrl }, {});
    return {
      destination: "forms",
      bestGuess: "forms",
      confidence: 0.97,
      title,
      sourceUrl: formUrl,
      fields,
      reasons: ["That's a Google/Microsoft Forms link"],
      assumed: [],
      classifier: "rules",
    };
  }

  if (!rawText && !sourceUrl && !input.metaTitle) {
    return notSureDraft(input, "", "notes", 0.1, "Nothing to read yet");
  }

  if (isJunk(rawText, Boolean(sourceUrl))) {
    return notSureDraft(input, sourceUrl, "notes", 0.1, "That doesn't look like something to post");
  }

  const fenced = /```/.test(rawText);
  if (fenced || (CODE_RE.test(rawText) && /[{};=]/.test(rawText) && rawText.length > 20)) {
    const title =
      rawText
        .split(/\n+/)
        .map((line) => line.trim())
        .find((line) => line && !line.startsWith("```") && !CODE_RE.test(line))
        ?.replace(/^(\/\/|#)\s*/, "")
        .slice(0, 110) ||
      rawText.match(/(?:function|def|class)\s+(\w+)/)?.[1] ||
      "Code snippet";
    const fields = snippetFields(input, {});
    return {
      destination: "snippets",
      bestGuess: "snippets",
      confidence: 0.86,
      title,
      sourceUrl,
      fields,
      reasons: ["Looks like code"],
      assumed: [],
      classifier: "rules",
    };
  }

  const lostItem = rawText.match(ITEM_RE);
  if (LOST_RE.test(lower) && lostItem) {
    const built = lostFoundFields(input, {});
    const kind = String(built.fields.kind);
    return {
      destination: "lost-found",
      bestGuess: "lost-found",
      confidence: 0.86,
      title: `${kind === "found" ? "Found" : "Lost"} ${String(built.fields.item).toLowerCase()}`,
      sourceUrl,
      fields: built.fields,
      reasons: [kind === "found" ? "Someone found an item" : "Someone lost an item"],
      assumed: built.assumed,
      classifier: "rules",
    };
  }

  const hasEventSignal = EVENT_RE.test(lower);
  const hasWhenOrWhere = Boolean(extractDateTime(combined)) || VENUE_RE.test(lower) || /register|rsvp|entry|prizes?|tickets?/i.test(lower);
  const officialNotice = NOTICE_RE.test(lower) || (EXAM_RE.test(lower) && /\b(students?|semester|university|vgu|office)\b/i.test(lower));

  if (hasEventSignal && hasWhenOrWhere && !(officialNotice && !/register|rsvp|prizes?|tickets?/i.test(lower))) {
    const built = eventFields(input, {});
    return {
      destination: "events",
      bestGuess: "events",
      confidence: 0.85,
      title: eventTitle(rawText),
      sourceUrl,
      fields: built.fields,
      reasons: ["Reads like an event poster"],
      assumed: built.assumed,
      classifier: "rules",
    };
  }

  if (officialNotice) {
    const built = noticeFields(input, {});
    const title = titleFromText(
      rawText.replace(/^(?:vgu\s+)?(?:notice|circular|notification)\s*[:\-]\s*/i, ""),
      "Campus notice",
    );
    return {
      destination: "notices",
      bestGuess: "notices",
      confidence: /notice|circular|notification/i.test(lower) ? 0.8 : 0.66,
      title,
      sourceUrl,
      fields: built.fields,
      reasons: ["Looks like an official notice"],
      assumed: built.assumed,
      classifier: "rules",
    };
  }

  if (DUE_RE.test(lower) && (extractDateTime(combined) || /submit|submission|deadline|due/i.test(lower))) {
    const built = deadlineFields(input, {});
    return {
      destination: "deadlines",
      bestGuess: "deadlines",
      confidence: 0.8,
      title: titleFromText(rawText, "Campus deadline"),
      sourceUrl,
      fields: built.fields,
      reasons: ["Has a due date"],
      assumed: built.assumed,
      classifier: "rules",
    };
  }

  if (/\b(startup|co-?founder|cofounder|founded|we(?:'re| are) building|launching)\b/i.test(lower) && rawText.length > 40) {
    const title = titleFromText(rawText, "Campus startup");
    return {
      destination: "startups",
      bestGuess: "startups",
      confidence: 0.68,
      title,
      sourceUrl,
      fields: startupFields(input, title, {}),
      reasons: ["Reads like a startup pitch"],
      assumed: [],
      classifier: "rules",
    };
  }

  if (sourceUrl && !isPdfUrl(sourceUrl)) {
    return {
      destination: "news",
      bestGuess: "news",
      confidence: 0.78,
      title: newsTitle({ ...input, sourceUrl }),
      sourceUrl,
      fields: newsFields({ ...input, sourceUrl }, {}),
      reasons: ["Shared as a link"],
      assumed: [],
      classifier: "rules",
    };
  }

  if (/\bnotes?\b|\bunit\s*\d|\bchapter\b|\bsyllabus\b|\bimportant questions?\b/i.test(lower) || rawText.length >= 140) {
    const title = titleFromText(rawText, "Campus notes");
    return {
      destination: "notes",
      bestGuess: "notes",
      confidence: 0.62,
      title,
      sourceUrl,
      fields: noteFields(input, {}),
      reasons: ["Looks like study material"],
      assumed: [],
      classifier: "rules",
    };
  }

  return notSureDraft(
    input,
    sourceUrl,
    sourceUrl ? "news" : extractDateTime(combined) ? "notices" : "notes",
    0.2,
    "Not sure where this goes yet — pick a section",
  );
}

function mergeFields(kind: DropKind, input: DropSourceInput, raw: Record<string, unknown>, title: string) {
  const builder = {
    forms: () => ({ fields: formFields(input, raw), assumed: [] as string[] }),
    deadlines: () => deadlineFields(input, raw),
    notes: () => ({ fields: noteFields(input, raw), assumed: [] as string[] }),
    snippets: () => ({ fields: snippetFields(input, raw), assumed: [] as string[] }),
    news: () => ({ fields: newsFields(input, raw), assumed: [] as string[] }),
    notices: () => noticeFields(input, raw),
    events: () => eventFields(input, raw),
    "lost-found": () => lostFoundFields(input, raw),
    startups: () => ({ fields: startupFields(input, title, raw), assumed: [] as string[] }),
  }[kind];
  return builder();
}

const llmResponseSchema = z.object({
  destination: z.enum(DROP_DESTINATIONS),
  bestGuess: z.enum(DROP_KINDS).optional(),
  title: z.string().optional().default(""),
  confidence: z.coerce.number().min(0).max(1).optional().default(0.5),
  fields: z.record(z.string(), z.unknown()).optional().default({}),
  reasons: z.array(z.string()).optional(),
});

export type DropLlmFn = (input: DropSourceInput) => Promise<unknown>;
const cache = globalThis as unknown as { dropLlmOverride?: DropLlmFn | null };

export function setDropLlm(fn: DropLlmFn | null) {
  cache.dropLlmOverride = fn;
}

function llmEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function geminiSchema() {
  const stringField = { type: "STRING" };
  return {
    type: "OBJECT",
    properties: {
      destination: { type: "STRING", enum: [...DROP_DESTINATIONS] },
      bestGuess: { type: "STRING", enum: [...DROP_KINDS] },
      title: { type: "STRING" },
      confidence: { type: "NUMBER" },
      reasons: { type: "ARRAY", items: { type: "STRING" } },
      fields: {
        type: "OBJECT",
        properties: {
          url: stringField,
          deadline: stringField,
          dueAt: stringField,
          startsAt: stringField,
          place: stringField,
          description: stringField,
          summary: stringField,
          category: stringField,
          department: stringField,
          audience: stringField,
          note: stringField,
          mandatory: { type: "BOOLEAN" },
          kind: stringField,
          subject: stringField,
          body: stringField,
          unit: stringField,
          branch: stringField,
          semester: stringField,
          language: stringField,
          code: stringField,
          item: stringField,
          happenedAt: stringField,
          collectAt: stringField,
          question: stringField,
          name: stringField,
          oneLiner: stringField,
          stage: stringField,
          website: stringField,
          contact: stringField,
          founders: stringField,
          hiring: { type: "BOOLEAN" },
        },
      },
    },
    required: ["destination", "title", "confidence", "fields"],
  };
}

const SYSTEM_PROMPT = `You sort scraps copied out of a college WhatsApp group into Campusly sections.
Sections and the fields each needs:
- forms: url, deadline, note, audience ("everyone" or "batch"), mandatory (boolean). Any forms.gle / docs.google.com/forms / forms.office.com link is forms.
- deadlines: dueAt, kind ("exam" or "assignment"), subject.
- notes: body, subject, unit, branch, semester.
- snippets: language, code, description.
- news: url, summary, category ("Campus" | "Tech" | "Placements").
- notices: summary, category ("exam" | "fee" | "event" | "holiday" | "placement" | "general"), deadline, department, audience.
- events: startsAt, place, description, category (one of ${EVENT_CATEGORY_VALUES.join(", ")}).
- lost-found: kind ("lost" | "found"), item, category (one of ${LOST_FOUND_CATEGORIES.join(", ")}), place, happenedAt, collectAt, question.
- startups: name, oneLiner, description, stage ("Idea" | "MVP" | "Live" | "Funded"), category, website, contact, founders, hiring (boolean).
Use ISO-8601 with +05:30 for dates when you can infer them. If a field is not in the text, leave it out rather than inventing it.
If the text is too thin or ambiguous, set destination to "not-sure" and bestGuess to the closest section with a low confidence.
Reply with JSON only.`;

function geminiPrompt(input: DropSourceInput): string {
  const text = [input.text, input.metaTitle ? `Page title: ${input.metaTitle}` : "", input.metaDescription ? `Page description: ${input.metaDescription}` : ""]
    .filter(Boolean)
    .join("\n")
    .slice(0, 6000);
  return `${SYSTEM_PROMPT}\n\nSource URL: ${input.sourceUrl || "(none)"}\nSubmission:\n${text}`;
}

async function callGemini(input: DropSourceInput): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: geminiPrompt(input) }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: geminiSchema(),
          temperature: 0.1,
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini failed (${res.status})`);
  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  if (!text.trim()) throw new Error("Gemini returned no text");
  return JSON.parse(text);
}

export async function classifyDrop(input: DropSourceInput): Promise<DropDraft> {
  const rules = rulesClassify(input);
  if (rules.classifier === "rules" && rules.confidence >= 0.9 && rules.destination !== "not-sure") return rules;
  const override = cache.dropLlmOverride ?? null;
  if (!override && !llmEnabled()) return rules;
  try {
    const raw = override ? await override(input) : await callGemini(input);
    if (!raw) return rules;
    const parsed = llmResponseSchema.parse(raw);
    const destination = parsed.destination;
    const bestGuess: DropKind =
      parsed.bestGuess ?? (destination !== "not-sure" ? destination : rules.bestGuess);
    const reportTitle = parsed.title.trim() || rules.title;
    const kind = destination === "not-sure" ? bestGuess : destination;
    const built =
      destination === "not-sure"
        ? { fields: {} as DropFields, assumed: [] as string[] }
        : mergeFields(kind, input, parsed.fields ?? {}, reportTitle);
    const title =
      destination === "not-sure"
        ? reportTitle
        : kind === "startups"
          ? String(built.fields.name || reportTitle)
          : reportTitle;
    return {
      destination,
      bestGuess,
      confidence: parsed.confidence,
      title,
      sourceUrl: pickRaw(parsed.fields ?? {}, "url", "website") || rules.sourceUrl,
      fields: built.fields,
      reasons: parsed.reasons?.length ? parsed.reasons : rules.reasons,
      assumed: built.assumed,
      classifier: "gemini",
    };
  } catch {
    return rules;
  }
}
