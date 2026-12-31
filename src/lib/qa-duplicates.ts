const STOP = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "to",
  "of",
  "in",
  "on",
  "for",
  "and",
  "or",
  "how",
  "what",
  "why",
  "when",
  "does",
  "do",
  "can",
  "this",
  "that",
  "with",
  "from",
]);

export type DuplicateHit = { id: string; body: string; score: number };

export class QaDuplicates {
  static tokens(text: string): Set<string> {
    return new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map((part) => part.trim())
        .filter((part) => part.length > 1 && !STOP.has(part)),
    );
  }

  static score(left: string, right: string): number {
    const a = QaDuplicates.tokens(left);
    const b = QaDuplicates.tokens(right);
    if (a.size === 0 || b.size === 0) return 0;
    let shared = 0;
    for (const token of a) {
      if (b.has(token)) shared += 1;
    }
    return shared / (a.size + b.size - shared);
  }

  static find(query: string, candidates: Array<{ id: string; body: string }>, minScore = 0.45): DuplicateHit[] {
    return candidates
      .map((candidate) => ({
        id: candidate.id,
        body: candidate.body,
        score: QaDuplicates.score(query, candidate.body),
      }))
      .filter((hit) => hit.score >= minScore)
      .sort((left, right) => right.score - left.score)
      .slice(0, 3);
  }
}
