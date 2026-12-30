import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  checkLinksForUser,
  expandShortLink,
  extractUrls,
  isShortenerHost,
  localSuspiciousUrl,
  lookalikeHost,
} from "@/lib/link-safety";
import { sql } from "@/lib/db";

describe("link safety", () => {
  it("extracts urls and drops trailing punctuation", () => {
    expect(extractUrls("see https://github.com/campusly.")).toEqual(["https://github.com/campusly"]);
  });

  it("flags lookalike domains", () => {
    expect(lookalikeHost("githab.com")).toBe(true);
    expect(lookalikeHost("github.com")).toBe(false);
  });

  it("marks raw ip and credential urls suspicious", () => {
    expect(localSuspiciousUrl("http://127.0.0.1/login")).toBe("raw ip host");
    expect(localSuspiciousUrl("https://user:pass@example.com")).toBe("credentials in url");
    expect(localSuspiciousUrl("https://vgu.ac.in")).toBeNull();
  });

  it("recognises short-link hosts", () => {
    expect(isShortenerHost("bit.ly")).toBe(true);
    expect(isShortenerHost("github.com")).toBe(false);
  });
});

describe("link verdicts", () => {
  it("marks a campus url safe, a lookalike blocked, and a raw ip suspicious", async () => {
    const created = new Date("2025-01-01");
    const safe = await checkLinksForUser("u-vishnu", created, "https://vgu.ac.in");
    expect(safe[0]?.verdict).toBe("safe");

    const lookalike = await checkLinksForUser("u-vishnu", created, "https://githab.com/login");
    expect(lookalike[0]?.verdict).toBe("blocked");
    expect(lookalike[0]?.reason).toBe("lookalike domain");

    const suspicious = await checkLinksForUser("u-vishnu", created, "http://8.8.8.8/login");
    expect(suspicious[0]?.verdict).toBe("suspicious");
  });

  it("blocks a host from the local blocklist", async () => {
    const text = await readFile("data/blocklist.txt", "utf8");
    const host = text
      .split("\n")
      .map((line) => line.trim().toLowerCase())
      .find((line) => line && !line.startsWith("#") && line.includes("."));
    expect(host).toBeTruthy();
    const checks = await checkLinksForUser("u-vishnu", new Date("2025-01-01"), `https://${host}/`);
    expect(checks[0]?.verdict).toBe("blocked");
  });

  it("expands a short link to its destination host", async () => {
    const expanded = await expandShortLink("https://bit.ly/3");
    expect(expanded.startsWith("http")).toBe(true);
    if (expanded !== "https://bit.ly/3") {
      expect(new URL(expanded).hostname).not.toBe("bit.ly");
    }
    const checks = await checkLinksForUser("u-vishnu", new Date("2025-01-01"), "https://bit.ly/3");
    expect(checks[0]?.url).toBe("https://bit.ly/3");
    expect(checks[0]?.expandedUrl).toBeTruthy();
  });

  it("rate limits links from accounts younger than 7 days", async () => {
    const id = `u-young-${Date.now()}`;
    await sql(
      `insert into users (id, email, name, initials, onboarded, created_at)
       values ($1, $2, 'Young', 'YG', true, now())`,
      [id, `${id}@vgu.ac.in`],
    );
    const checks = await checkLinksForUser(
      id,
      new Date(),
      "https://vgu.ac.in https://github.com https://unstop.com https://base.org",
    );
    expect(checks.every((check) => check.verdict === "blocked")).toBe(true);
    expect(checks[0]?.reason).toBe("new-account rate limit");
  });
});
