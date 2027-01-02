import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { classifyDrop, extractDateTime, localIso, normalizeDateTimeInput, setDropLlm } from "@/lib/drop-classify";
import { extractPdfText } from "@/lib/pdf-text";
import { buildNotePdf } from "@/lib/pdf";

function fixture(name: string) {
  return readFileSync(path.join(process.cwd(), "tests/fixtures/drop", name), "utf8").trim();
}

describe("drop classifier rules", () => {
  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    setDropLlm(null);
  });
  afterEach(() => {
    setDropLlm(null);
  });

  it("routes the WhatsApp forms line to Forms, flagged mandatory for all", async () => {
    const draft = await classifyDrop({ text: fixture("forms-link.txt") });
    expect(draft.destination).toBe("forms");
    expect(draft.classifier).toBe("rules");
    expect(draft.confidence).toBeGreaterThan(0.9);
    expect(draft.fields.url).toBe("https://forms.gle/akCSL9ha8mm7VLpN8");
    expect(draft.fields.mandatory).toBe(true);
    expect(draft.fields.audience).toBe("everyone");
    expect(String(draft.fields.note)).toMatch(/mandatory for all/i);
    expect(draft.title).toMatch(/All Students Fill This Form/i);
    expect(String(draft.fields.deadline)).toBeTruthy();
  });

  it("routes a WhatsApp message with a forms link to Forms", async () => {
    const draft = await classifyDrop({ text: fixture("whatsapp.txt") });
    expect(draft.destination).toBe("forms");
    expect(draft.fields.url).toBe("https://forms.gle/akCSL9ha8mm7VLpN8");
  });

  it("reads a PDF notice and classifies it as a notice with a date", async () => {
    const pdf = buildNotePdf("VGU Notice", fixture("notice.txt"));
    const text = extractPdfText(pdf);
    expect(text).toContain("VGU Notice");
    expect(text).toContain("Mid-semester examination begins on 10 February 2027");
    const draft = await classifyDrop({ text });
    expect(draft.destination).toBe("notices");
    expect(draft.fields.category).toBe("exam");
    expect(String(draft.fields.deadline)).toContain("2027-02-10");
  });

  it("extracts text from Flate-compressed PDF streams", () => {
    const content = "BT /F1 12 Tf 48 700 Td (Compressed notice text) Tj ET";
    const compressed = deflateSync(Buffer.from(content, "latin1"));
    const pdf = Buffer.concat([
      Buffer.from("%PDF-1.4\n1 0 obj<< /Length " + compressed.length + " /Filter /FlateDecode >>stream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\nendobj\n%%EOF", "latin1"),
    ]);
    expect(extractPdfText(pdf)).toContain("Compressed notice text");
  });

  it("routes a news link to News with host metadata", async () => {
    const draft = await classifyDrop({
      text: fixture("news-item.txt"),
      metaTitle: "IIT Delhi launches new AI research centre",
      metaDescription: "The centre will focus on open models and campus research.",
    });
    expect(draft.destination).toBe("news");
    expect(draft.fields.url).toBe("https://news.example.com/iitd-ai-centre");
    expect(draft.fields.category).toBe("Tech");
  });

  it("routes an event poster text to Events with parsed date and venue", async () => {
    const draft = await classifyDrop({ text: fixture("event-poster.txt") });
    expect(draft.destination).toBe("events");
    expect(draft.title).toMatch(/CODE RED 5.0 Hackathon/i);
    expect(draft.fields.category).toBe("Hackathons");
    expect(String(draft.fields.startsAt)).toContain("2027-02-14");
    expect(String(draft.fields.startsAt)).toContain("10:00");
    expect(String(draft.fields.place)).toMatch(/VGU Auditorium/i);
  });

  it("says not sure for a junk WhatsApp message instead of guessing", async () => {
    const draft = await classifyDrop({ text: fixture("junk.txt") });
    expect(draft.destination).toBe("not-sure");
    expect(draft.confidence).toBeLessThan(0.3);
    expect(draft.bestGuess).toBe("notes");
  });

  it("routes deadlines, lost and found, deadlines, and snippets on clear signals", async () => {
    const deadline = await classifyDrop({ text: fixture("deadline.txt") });
    expect(deadline.destination).toBe("deadlines");
    expect(deadline.fields.kind).toBe("assignment");
    expect(String(deadline.fields.dueAt)).toContain("2027-01-20");

    const lost = await classifyDrop({ text: fixture("lost.txt") });
    expect(lost.destination).toBe("lost-found");
    expect(lost.fields.kind).toBe("lost");
    expect(lost.fields.category).toBe("bottle");
    expect(String(lost.fields.place)).toMatch(/library/i);

    const snippet = await classifyDrop({ text: fixture("snippet.txt") });
    expect(snippet.destination).toBe("snippets");
    expect(snippet.fields.language).toBe("Python");
    expect(String(snippet.fields.code)).toContain("def bsearch");
  });

  it("parses dates and normalizes datetime-local input", () => {
    expect(extractDateTime("mid-sem begins on 10 February 2027 at 9:30 am")).toEqual({
      date: "2027-02-10",
      time: "09:30",
    });
    expect(extractDateTime("Form closes 25/01/2027")).toEqual({ date: "2027-01-25" });
    expect(extractDateTime("Hackathon 14-15 Feb 2027")).toEqual({ date: "2027-02-14" });
    expect(extractDateTime("Hackathon 14–15 Feb")?.date).toMatch(/^\d{4}-02-14$/);
    expect(normalizeDateTimeInput("2027-02-10T10:30")).toBe("2027-02-10T10:30:00+05:30");
    expect(normalizeDateTimeInput("2027-02-10")).toBe("2027-02-10T23:59:00+05:30");
    expect(localIso("2027-02-10", "10:00")).toBe("2027-02-10T10:00:00+05:30");
  });

  it("uses an injected model for fuzzy text and falls back to rules on failure", async () => {
    const fuzzy = "come to the thing on friday, it'll be fun";
    setDropLlm(async () => ({
      destination: "events",
      title: "Friday hangout",
      confidence: 0.72,
      fields: { startsAt: "2027-02-12T17:00:00+05:30", place: "Amphitheatre", category: "Meetup" },
    }));
    const draft = await classifyDrop({ text: fuzzy });
    expect(draft.classifier).toBe("gemini");
    expect(draft.destination).toBe("events");
    expect(draft.fields.place).toBe("Amphitheatre");

    setDropLlm(async () => {
      throw new Error("Gemini down");
    });
    const fallback = await classifyDrop({ text: fuzzy });
    expect(fallback.classifier).toBe("rules");
    expect(fallback.destination).toBe("not-sure");
  });
});
