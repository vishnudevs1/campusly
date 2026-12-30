import { z } from "zod";

export const NOTICE_CATEGORIES = ["exam", "fee", "event", "holiday", "placement", "general"] as const;

export const noticeSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  department: z.string().optional().default(""),
  audience: z.string().optional().default(""),
  dates: z.array(z.string()).default([]),
  deadline: z.string().nullable().optional(),
  category: z.enum(NOTICE_CATEGORIES),
  source_url: z.string().optional().default(""),
});

export type NoticeExtract = z.infer<typeof noticeSchema> & {
  lowConfidence: string[];
  confidence: Record<string, number>;
};

type LlmFn = (text: string) => Promise<unknown>;
let llmOverride: LlmFn | null = null;

export function setNoticeLlm(fn: LlmFn | null) {
  llmOverride = fn;
}

export function normalizeTitle(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function contentHash(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function simhash(text: string) {
  const tokens = normalizeTitle(text).split(" ").filter(Boolean);
  const bits = Array.from({ length: 32 }, () => 0);
  for (const token of tokens) {
    const hash = Number.parseInt(contentHash(token), 16);
    for (let i = 0; i < 32; i += 1) bits[i] += hash & (1 << i) ? 1 : -1;
  }
  return bits.map((value) => (value >= 0 ? "1" : "0")).join("");
}

export function hamming(a: string, b: string) {
  let n = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) if (a[i] !== b[i]) n += 1;
  return n;
}

export function heuristicExtract(text: string, sourceUrl = ""): NoticeExtract {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const title = lines[0]?.slice(0, 140) || "Campus notice";
  const summary = lines.slice(1, 3).join(" ").slice(0, 240) || title;
  const lower = text.toLowerCase();
  const category = /exam|mid[- ]?sem|end[- ]?sem/.test(lower)
    ? "exam"
    : /fee|tuition/.test(lower)
      ? "fee"
      : /holiday|closed/.test(lower)
        ? "holiday"
        : /placement|recruit/.test(lower)
          ? "placement"
          : /fest|event|hackathon/.test(lower)
            ? "event"
            : "general";
  const dateMatch = text.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/);
  const deadline = dateMatch ? new Date(dateMatch[1]!).toISOString() : null;
  const lowConfidence = ["title", "summary", "department", "audience", "dates", "deadline", "category"].filter((field) => {
    if (field === "deadline") return !deadline;
    if (field === "department" || field === "audience") return true;
    if (field === "dates") return !dateMatch;
    return false;
  });
  return {
    title,
    summary,
    department: "",
    audience: "",
    dates: dateMatch ? [dateMatch[1]!] : [],
    deadline,
    category,
    source_url: sourceUrl,
    lowConfidence,
    confidence: {
      title: title === "Campus notice" ? 0.4 : 0.7,
      deadline: deadline ? 0.55 : 0.2,
      category: 0.6,
    },
  };
}

async function callConfiguredLlm(text: string) {
  const url = process.env.NOTICE_LLM_URL?.trim();
  const key = process.env.NOTICE_LLM_API_KEY?.trim();
  if (!url || !key) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.NOTICE_LLM_MODEL || "notice-extract",
      text,
      schema: ["title", "summary", "department", "audience", "dates", "deadline", "category", "source_url"],
    }),
  });
  if (!res.ok) throw new Error(`Notice LLM failed (${res.status})`);
  return res.json();
}

export async function extractNotice(text: string, sourceUrl = ""): Promise<NoticeExtract> {
  const raw = llmOverride ? await llmOverride(text) : ((await callConfiguredLlm(text)) ?? heuristicExtract(text, sourceUrl));
  const parsed = noticeSchema.safeParse(raw);
  if (!parsed.success) {
    const fallback = heuristicExtract(text, sourceUrl);
    fallback.lowConfidence = [...new Set([...fallback.lowConfidence, "title", "category", "deadline"])];
    return fallback;
  }
  const lowConfidence = Array.isArray((raw as { lowConfidence?: string[] }).lowConfidence)
    ? ((raw as { lowConfidence: string[] }).lowConfidence ?? [])
    : heuristicExtract(text, sourceUrl).lowConfidence;
  return {
    ...parsed.data,
    source_url: parsed.data.source_url || sourceUrl,
    lowConfidence,
    confidence: ((raw as { confidence?: Record<string, number> }).confidence ?? {}) as Record<string, number>,
  };
}

export async function ocrBytes(bytes: Buffer, mime: string) {
  if (process.env.NOTICE_OCR === "off") return "";
  if (mime === "application/pdf") {
    const extracted = bytes
      .toString("latin1")
      .match(/\(([^)]+)\)/g)
      ?.map((part) => part.slice(1, -1))
      .join(" ")
      .trim();
    if (extracted && extracted.length > 20) return extracted;
  }
  try {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    const result = await worker.recognize(bytes);
    await worker.terminate();
    return result.data.text || "";
  } catch {
    return bytes.toString("utf8").slice(0, 4000);
  }
}
