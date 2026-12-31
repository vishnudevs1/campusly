import { describe, expect, it } from "vitest";
import { QaBoard } from "@/lib/qa-board";
import { QaDuplicates } from "@/lib/qa-duplicates";
import { sql } from "@/lib/db";

describe("duplicate questions", () => {
  it("scores near-identical doubts as duplicates and ignores unrelated ones", () => {
    expect(QaDuplicates.score("How does 0/1 knapsack DP work?", "How does 0/1 knapsack DP work on page 12?")).toBeGreaterThan(0.45);
    expect(QaDuplicates.score("How does 0/1 knapsack DP work?", "Where is the fest venue?")).toBeLessThan(0.2);
    const hits = QaDuplicates.find("0/1 knapsack DP transition", [
      { id: "q1", body: "Explain the 0/1 knapsack DP transition" },
      { id: "q2", body: "Need OS scheduling notes" },
    ]);
    expect(hits[0]?.id).toBe("q1");
  });
});

describe("verified answers", () => {
  it("lets faculty, class reps, moderators, and admins verify", () => {
    expect(QaBoard.canVerify({ role: "faculty" })).toBe(true);
    expect(QaBoard.canVerify({ role: "class_rep" })).toBe(true);
    expect(QaBoard.canVerify({ role: "moderator" })).toBe(true);
    expect(QaBoard.canVerify({ role: "admin" })).toBe(true);
    expect(QaBoard.canVerify({ role: "student" })).toBe(false);
    expect(QaBoard.canVerify(null)).toBe(false);
  });

  it("keeps a single verified answer on a question", async () => {
    const asker = {
      id: "u-riya",
      email: "riya.sharma@vgu.ac.in",
      name: "Riya Sharma",
      initials: "RS",
      college: "VGU Jaipur",
      branch: "CS",
      semester: 4,
      section: "B",
      interests: [],
      onboarded: true,
      created_at: "2025-08-12T10:00:00Z",
      handle: null,
      bio: null,
      role: "student",
    };
    const senior = { ...asker, id: "u-vishnu", email: "vishnu.kumar@vgu.ac.in", name: "Vishnu Kumar", initials: "VK", role: "class_rep" };
    const asked = await QaBoard.ask("note-dp-trees", asker, `Unit test knapsack doubt ${Date.now()}`);
    expect(asked.ok).toBe(true);
    if (!asked.ok) return;
    const first = await QaBoard.answer("note-dp-trees", asker, asked.id, "Use a 1D array and walk capacity backwards.");
    const second = await QaBoard.answer("note-dp-trees", senior, asked.id, "Same idea, plus the tree DP page.");
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    const denied = await QaBoard.verify(asker, first.id);
    expect(denied.ok).toBe(false);
    const marked = await QaBoard.verify(senior, first.id);
    expect(marked.ok).toBe(true);
    const moved = await QaBoard.verify(senior, second.id);
    expect(moved.ok).toBe(true);
    const rows = await sql<{ id: string; verified_at: string | null }>(
      "select id, verified_at from messages where parent_id = $1",
      [asked.id],
    );
    expect(rows.find((row) => row.id === first.id)?.verified_at).toBeNull();
    expect(rows.find((row) => row.id === second.id)?.verified_at).toBeTruthy();
  });
});
