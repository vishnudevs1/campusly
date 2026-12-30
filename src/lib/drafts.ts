export function draftKey(kind: string, id = "new"): string {
  return `campusly-draft:${kind}:${id}`;
}

export function readDraft<T>(kind: string, id = "new"): T | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(draftKey(kind, id));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeDraft(kind: string, value: unknown, id = "new") {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(draftKey(kind, id), JSON.stringify(value));
}

export function clearDraft(kind: string, id = "new") {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(draftKey(kind, id));
}
