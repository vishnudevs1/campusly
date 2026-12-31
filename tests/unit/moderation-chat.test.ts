import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { MessageFilter } from "@/lib/message-filter";
import { Slowmode } from "@/lib/slowmode";

describe("keyword and link filter", () => {
  it("blocks configured keywords before a message posts", () => {
    expect(MessageFilter.keywordHit("Please share your OTP now", ["share your otp"])).toBe("share your otp");
    expect(MessageFilter.keywordHit("Need the seating plan", ["share your otp"])).toBeNull();
  });

  it("rejects a blocked host through the existing Safe Browsing provider path", async () => {
    const text = await readFile("data/blocklist.txt", "utf8");
    const host = text
      .split("\n")
      .map((line) => line.trim().toLowerCase())
      .find((line) => line && !line.startsWith("#") && line.includes("."));
    expect(host).toBeTruthy();
    const verdict = await MessageFilter.inspect(`see https://${host}/claim`, null);
    expect(verdict.ok).toBe(false);
  });

  it("rejects a lookalike campus domain before posting", async () => {
    const verdict = await MessageFilter.inspect("open https://githab.com/login", null);
    expect(verdict.ok).toBe(false);
  });

  it("allows ordinary campus chat", async () => {
    const verdict = await MessageFilter.inspect("Bring laptops to the lounge", null);
    expect(verdict.ok).toBe(true);
  });
});

describe("slowmode", () => {
  it("clamps the wait window and reports remaining time", () => {
    expect(Slowmode.clamp(-4)).toBe(0);
    expect(Slowmode.clamp(12.8)).toBe(12);
    expect(Slowmode.clamp(99_999)).toBe(6 * 60 * 60);
    const now = Date.parse("2026-12-31T08:00:10.000Z");
    expect(Slowmode.remainingMs("2026-12-31T08:00:00.000Z", 15, now)).toBe(5000);
    expect(Slowmode.remainingMs("2026-12-31T08:00:00.000Z", 5, now)).toBe(0);
    expect(Slowmode.remainingMs(null, 15, now)).toBe(0);
  });
});
