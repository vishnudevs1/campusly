export type KlipyKind = "gifs" | "stickers" | "static-memes";

export type KlipyItem = {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
};

function pickUrl(file: Record<string, unknown> | undefined, size: string, format: string): string {
  const bucket = file?.[size] as Record<string, { url?: string }> | undefined;
  return bucket?.[format]?.url ?? "";
}

export function klipyEnabled(): boolean {
  return (process.env.KLIPY_API_KEY?.trim() ?? "") !== "";
}

export async function searchKlipy(
  kind: KlipyKind,
  query: string,
  customerId: string,
): Promise<KlipyItem[]> {
  const key = process.env.KLIPY_API_KEY?.trim() ?? "";
  if (!key) return [];
  const path = query.trim()
    ? `https://api.klipy.com/api/v1/${encodeURIComponent(key)}/${kind}/search`
    : `https://api.klipy.com/api/v1/${encodeURIComponent(key)}/${kind}/trending`;
  const params = new URLSearchParams({
    per_page: "24",
    customer_id: customerId,
  });
  if (query.trim()) params.set("q", query.trim());
  const response = await fetch(`${path}?${params}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return [];
  const json = (await response.json()) as {
    data?: { data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>;
  };
  const rows = Array.isArray(json.data)
    ? json.data
    : Array.isArray(json.data?.data)
      ? json.data.data
      : [];
  return rows
    .map((row) => {
      const file = row.file as Record<string, unknown> | undefined;
      const preview =
        pickUrl(file, "sm", "webp") ||
        pickUrl(file, "sm", "gif") ||
        pickUrl(file, "xs", "gif") ||
        pickUrl(file, "md", "gif");
      const url =
        pickUrl(file, "md", "gif") ||
        pickUrl(file, "hd", "gif") ||
        pickUrl(file, "sm", "gif") ||
        preview;
      return {
        id: String(row.id ?? row.slug ?? url),
        title: String(row.title ?? "GIF"),
        previewUrl: preview || url,
        url,
      };
    })
    .filter((item) => item.url);
}
