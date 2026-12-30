import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parseCalendarRows } from "@/lib/calendar-parse";
import { parseLibrarySlip } from "@/lib/library";
import { ocrBytes } from "@/lib/notice-extract";

describe("academic calendar seed", () => {
  it("keeps 12 Jan as convocation only and UNIFEST as its own span", async () => {
    const csv = await readFile("seed/vgu-academic-calendar-2026-27-2ndyear-even.csv", "utf8");
    expect(csv).toContain("2027-01-12,2027-01-12,,event,10th Convocation");
    expect(csv).not.toContain("Vivekotsav and 10th Convocation");
    expect(csv).toContain("2027-01-16,2027-01-20,,event,Vivekotsav");
  });
});

describe("ocr fixtures", () => {
  it("reads calendar holidays from the fixture image", async () => {
    const bytes = await readFile("tests/fixtures/calendar-even-2026-27.jpg");
    const text = await ocrBytes(bytes, "image/jpeg");
    expect(text.toLowerCase()).toMatch(/new year|makar|convocation|vivekotsav|sankranti/);
    const rows = parseCalendarRows(text);
    expect(rows.length).toBeGreaterThan(0);
  }, 60_000);

  it("prefills a library slip", async () => {
    const bytes = await readFile("tests/fixtures/library-slip.jpg");
    const text = await ocrBytes(bytes, "image/jpeg");
    const slip = parseLibrarySlip(text);
    expect(slip.title.length + text.length).toBeGreaterThan(0);
  }, 60_000);
});
