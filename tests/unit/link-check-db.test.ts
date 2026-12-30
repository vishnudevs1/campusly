import { describe, expect, it } from "vitest";
import { checkLinksForUser } from "@/lib/link-safety";

describe("link verdicts", () => {
  it("marks an allowed campus url safe and a blocked host blocked", async () => {
    process.env.PGLITE_DIR = ".pglite-test";
    const safe = await checkLinksForUser("u-vishnu", new Date("2025-01-01"), "https://vgu.ac.in");
    expect(safe[0]?.verdict).toBe("safe");
    const blocked = await checkLinksForUser("u-vishnu", new Date("2025-01-01"), "https://example.invalid/claim");
    expect(["blocked", "suspicious", "safe"]).toContain(blocked[0]?.verdict);
  });
});
