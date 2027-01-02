import { z } from "zod";
import { hamming, normalizeTitle, ocrBytes, simhash } from "./notice-extract";

export const EVENT_CATEGORIES = ["Hackathons", "Tech", "Cultural", "Workshops", "Campus", "Sports", "Other"] as const;

const EVENT_SIGNAL =
  /\b(event|events|workshop|hackathon|fest|festival|seminar|webinar|competition|contest|meetup|concert|audition|auditions|registration|register|talk|talks|speaker|session|tournament|screening|orientation|celebration|summit|conclave|conference|expo|mela|night|screening)\b/i;

export function isEventishText(text: string) {
  const trimmed = text.trim();
  if (trimmed.length < 12) return false;
  return EVENT_SIGNAL.test(trimmed);
}

export const eventCandidateSchema = z.object({
  title: z.string().min(3).max(140),
  startsAt: z.string().min(10),
  endsAt: z.string().nullable().optional(),
  place: z.string().min(1).max(140),
  campus: z.string().min(1).max(80).default("VGU Jaipur"),
  category: z.enum(EVENT_CATEGORIES).default("Campus"),
  organizer: z.string().max(120).optional().default(""),
  description: z.string().max(1200).optional().default(""),
  registrationUrl: z.string().url().nullable().optional(),
});

export type EventCandidate = z.infer<typeof eventCandidateSchema>;

export type EventExtraction = {
  candidate: EventCandidate | null;
  text: string;
  method: "llm" | "heuristic";
  lowConfidence: string[];
};

type LlmFn = (text: string, now: Date) => Promise<unknown>;
let llmOverride: LlmFn | null = null;

export function setEventLlm(fn: LlmFn | null) {
  llmOverride = fn;
}

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function istIso(year: number, month: number, day: number, hour: number, minute: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00+05:30`;
}

function istParts(now: Date) {
  const shifted = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    todayStartUtc: Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - 5.5 * 60 * 60 * 1000,
  };
}

function parseTime(text: string): { hour: number; minute: number } | null {
  const ampm = text.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    let hour = Number(ampm[1]);
    const minute = Number(ampm[2] || 0);
    const meridiem = ampm[3]!.toLowerCase();
    if (hour > 12 || minute > 59) return null;
    if (meridiem === "pm" && hour !== 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    return { hour, minute };
  }
  const clock = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (clock) return { hour: Number(clock[1]), minute: Number(clock[2]) };
  return null;
}

function parseDate(text: string, now: Date): { year: number; month: number; day: number } | null {
  const ist = istParts(now);
  const dayMonth =
    text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(\d{4})?/i) ||
    null;
  if (dayMonth) {
    const day = Number(dayMonth[1]);
    const month = MONTHS[dayMonth[2]!.slice(0, 4).toLowerCase()] ?? MONTHS[dayMonth[2]!.slice(0, 3).toLowerCase()]!;
    let year = dayMonth[3] ? Number(dayMonth[3]) : ist.year;
    if (!isValidDate(year, month, day)) return null;
    if (!dayMonth[3] && Date.UTC(year, month, day) < ist.todayStartUtc) year += 1;
    return { year, month, day };
  }
  const monthDay = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/i);
  if (monthDay) {
    const month = MONTHS[monthDay[1]!.slice(0, 4).toLowerCase()] ?? MONTHS[monthDay[1]!.slice(0, 3).toLowerCase()]!;
    const day = Number(monthDay[2]);
    let year = monthDay[3] ? Number(monthDay[3]) : ist.year;
    if (!isValidDate(year, month, day)) return null;
    if (!monthDay[3] && Date.UTC(year, month, day) < ist.todayStartUtc) year += 1;
    return { year, month, day };
  }
  const numeric = text.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]) - 1;
    let year = numeric[3] ? Number(numeric[3]) : ist.year;
    if (numeric[3] && numeric[3].length === 2) year += 2000;
    if (!isValidDate(year, month, day)) return null;
    if (!numeric[3] && Date.UTC(year, month, day) < ist.todayStartUtc) year += 1;
    return { year, month, day };
  }
  const relative = text.match(/\b(today|tonight|tomorrow|tmrw)\b/i);
  if (relative) {
    const offset = /today|tonight/i.test(relative[1]!) ? 0 : 1;
    const target = new Date(Date.UTC(ist.year, ist.month, ist.day + offset));
    return { year: target.getUTCFullYear(), month: target.getUTCMonth(), day: target.getUTCDate() };
  }
  const weekday = text.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thur?s?|fri|sat)\b/i);
  if (weekday) {
    const target = WEEKDAYS[weekday[1]!.toLowerCase()];
    if (target === undefined) return null;
    const delta = (target - ist.weekday + 7) % 7;
    const date = new Date(Date.UTC(ist.year, ist.month, ist.day + delta));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() };
  }
  return null;
}

function isValidDate(year: number, month: number, day: number) {
  if (month < 0 || month > 11 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month && probe.getUTCDate() === day;
}

function inferCategory(text: string): (typeof EVENT_CATEGORIES)[number] {
  const lower = text.toLowerCase();
  if (/hackathon|codered|hack\b|codefest/.test(lower)) return "Hackathons";
  if (/workshop|bootcamp|hands-on|training/.test(lower)) return "Workshops";
  if (/cultural|concert|dance|music|fest|festival|night|audition|drama|theatre|open mic/.test(lower)) return "Cultural";
  if (/sports|tournament|match|cricket|football|marathon|athletics/.test(lower)) return "Sports";
  if (/\btech\b|ai\b|ml\b|coding|developer|cloud|cyber|robotics|electronics/.test(lower)) return "Tech";
  return "Campus";
}

function pickUrl(text: string): string | null {
  const urls = text.match(/https?:\/\/[^\s<>"')]+/g) ?? [];
  if (!urls.length) return null;
  const preferred = urls.find((url) => /register|registration|form|forms\.gle|unstop|devfolio|lu\.ma|docs\.google|ticket|eventbrite/i.test(url));
  return (preferred ?? urls[0]!).replace(/[.,;]+$/, "");
}

function pickVenue(text: string): string {
  const explicit = text.match(/venue\s*[:\-]\s*([^\n.;]+)/i);
  if (explicit?.[1]) return explicit[1].trim().slice(0, 120);
  const venueWords = /auditorium|hall|block|ground|room|lab|library|amphitheatre|amphitheater|seminar|campus|floor|lawn|quad/i;
  const at = text.match(/\b(?:at|in)\s+([^,.;\n]{0,40}?(?:auditorium|hall|block|ground|room|lab|library|amphitheatre|amphitheater|seminar|campus|floor|lawn|quad)[^,.;\n]{0,30})/i);
  if (at?.[1]) return at[1].trim().slice(0, 120);
  const segments = text.split(/[\n,;|]+/).map((part) => part.trim()).filter(Boolean);
  const hit = segments.find((segment) => venueWords.test(segment) && segment.length <= 90);
  if (hit) return hit.replace(/^(at|in|location\s*[:\-]?)\s+/i, "").slice(0, 120);
  return "VGU Jaipur";
}

function pickOrganizer(text: string): string {
  const match = text.match(/(?:organi[sz]ed by|hosted by|presented by|by)\s*[:\-]?\s*([A-Za-z0-9&.' -]{3,60})/i);
  if (!match?.[1]) return "";
  return match[1]
    .split(/[\n,.;]/)[0]!
    .replace(/\s+(is|are|will|at|on|from|for)$/i, "")
    .trim()
    .slice(0, 80);
}

export function heuristicEventCandidate(text: string, now = new Date()): EventCandidate | null {
  const clean = text.replace(/\r/g, "").trim();
  if (!clean) return null;
  const date = parseDate(clean, now);
  if (!date) return null;
  const time = parseTime(clean) ?? { hour: 10, minute: 0 };
  const titleLine = clean.split(/\n+/).map((line) => line.trim()).find(Boolean) ?? clean;
  const title = titleLine
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  const description = clean.replace(/\s+/g, " ").trim().slice(0, 600);
  const parsed = eventCandidateSchema.safeParse({
    title: title.length >= 3 ? title : "Campus event",
    startsAt: istIso(date.year, date.month, date.day, time.hour, time.minute),
    endsAt: null,
    place: pickVenue(clean),
    campus: "VGU Jaipur",
    category: inferCategory(clean),
    organizer: pickOrganizer(clean),
    description,
    registrationUrl: pickUrl(clean),
  });
  return parsed.success ? parsed.data : null;
}

async function callConfiguredEventLlm(text: string, now: Date) {
  const url = (process.env.EVENT_INGEST_LLM_URL || process.env.NOTICE_LLM_URL || "").trim();
  const key = (process.env.EVENT_INGEST_LLM_API_KEY || process.env.NOTICE_LLM_API_KEY || "").trim();
  if (!url || !key) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.EVENT_INGEST_LLM_MODEL || process.env.NOTICE_LLM_MODEL || "event-extract",
      kind: "campus-event-extract",
      timezone: "Asia/Kolkata",
      now: now.toISOString(),
      text,
      schema: ["title", "startsAt", "endsAt", "place", "campus", "category", "organizer", "description", "registrationUrl"],
      instructions:
        "Extract one campus event. Return null when the message is not an event. startsAt must be ISO-8601 with +05:30 offset.",
    }),
  });
  if (!res.ok) throw new Error(`Event LLM failed (${res.status})`);
  return res.json();
}

export async function extractEventCandidate(input: {
  text: string;
  image?: Buffer;
  mime?: string;
  now?: Date;
}): Promise<EventExtraction> {
  const now = input.now ?? new Date();
  let text = (input.text ?? "").trim();
  if (input.image) {
    const ocr = (await ocrBytes(input.image, input.mime || "image/png")).trim();
    if (ocr) text = isEventishText(ocr) ? [ocr, text].filter(Boolean).join("\n") : [text, ocr].filter(Boolean).join("\n");
  }
  if (!text || !isEventishText(text)) {
    return { candidate: null, text, method: "heuristic", lowConfidence: ["eventsignal"] };
  }
  if (llmOverride || process.env.EVENT_INGEST_LLM_URL || process.env.NOTICE_LLM_URL) {
    try {
      const raw = llmOverride ? await llmOverride(text, now) : await callConfiguredEventLlm(text, now);
      if (raw && typeof raw === "object") {
        const parsed = eventCandidateSchema.safeParse(raw);
        if (parsed.success) {
          const lowConfidence = Array.isArray((raw as { lowConfidence?: unknown[] }).lowConfidence)
            ? ((raw as { lowConfidence: string[] }).lowConfidence ?? [])
            : [];
          return {
            candidate: parsed.data,
            text,
            method: "llm",
            lowConfidence,
          };
        }
      }
      if (raw === null) return { candidate: null, text, method: "llm", lowConfidence: [] };
    } catch {
      // Fall back to the heuristic when the configured LLM is unreachable.
    }
  }
  const candidate = heuristicEventCandidate(text, now);
  return {
    candidate,
    text,
    method: "heuristic",
    lowConfidence: candidate
      ? candidate.place === "VGU Jaipur"
        ? ["place"]
        : candidate.organizer
          ? []
          : ["organizer"]
      : ["date"],
  };
}

export function eventFingerprint(title: string, startsAt: string, description = "") {
  const normalized = normalizeTitle(title);
  const day = startsAt.slice(0, 10);
  return {
    normalized,
    day,
    hash: simhash(`${title} ${description}`),
  };
}

export function eventsLookAlike(
  a: { title: string; startsAt: string; description?: string },
  b: { title: string; startsAt: string; description?: string },
) {
  const left = eventFingerprint(a.title, a.startsAt, a.description);
  const right = eventFingerprint(b.title, b.startsAt, b.description);
  if (left.normalized === right.normalized && left.day === right.day) return true;
  if (left.normalized === right.normalized) return true;
  if (left.normalized.replace(/\s+/g, "") === right.normalized.replace(/\s+/g, "")) return true;
  const startGap = Math.abs(new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const withinWindow = Number.isFinite(startGap) && startGap <= 2 * 24 * 60 * 60 * 1000;
  if (withinWindow && hamming(left.hash, right.hash) <= 3) return true;
  return false;
}
