export type Cursor = { at: string; id: string };

export function encodeCursor(at: string, id: string): string {
  return Buffer.from(`${at}|${id}`).toString("base64url");
}

export function decodeCursor(value: string | null): Cursor | null {
  if (!value) return null;
  try {
    const [at, id] = Buffer.from(value, "base64url").toString("utf8").split("|");
    if (!at || !id) return null;
    return { at, id };
  } catch {
    return null;
  }
}

export function cursorStamp(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

export function pageLimit(value: string | null, fallback = 20, max = 40): number {
  const n = Number(value ?? fallback);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(n)));
}
