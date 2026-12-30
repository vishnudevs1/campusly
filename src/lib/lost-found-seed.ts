type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export const LOST_FOUND_SAMPLES = [
  {
    id: "lf-sample-bottle",
    kind: "found",
    item: "Sample · Blue water bottle",
    category: "bottle",
    place: "Library lawn",
    collect_at: "Library desk",
  },
  {
    id: "lf-sample-id",
    kind: "found",
    item: "Sample · Student ID card",
    category: "ID card",
    place: "AB-1 lobby",
    collect_at: "Campus security desk",
  },
  {
    id: "lf-sample-keys",
    kind: "lost",
    item: "Sample · Keys with a red tag",
    category: "keys",
    place: "Cafeteria",
    collect_at: "Cafeteria counter",
  },
  {
    id: "lf-sample-notebook",
    kind: "lost",
    item: "Sample · DSA notebook",
    category: "books",
    place: "LT-3",
    collect_at: "LT-3 podium",
  },
  {
    id: "lf-sample-umbrella",
    kind: "found",
    item: "Sample · Black umbrella",
    category: "other",
    place: "Hostel gate",
    collect_at: "Hostel warden desk",
  },
] as const;

export function lostFoundSamplesVisible(stage = process.env.APP_STAGE?.trim().toLowerCase() || "pilot") {
  return stage !== "launch";
}

export async function ensureLostFoundSamples(query: Query) {
  for (const item of LOST_FOUND_SAMPLES) {
    await query(
      `insert into lost_found_items (
         id, author_id, kind, item, category, place, happened_at, collect_at, status, sample
       ) values ($1, 'u-riya', $2, $3, $4, $5, now(), $6, 'open', true)
       on conflict (id) do update set
         item = excluded.item,
         category = excluded.category,
         place = excluded.place,
         collect_at = excluded.collect_at,
         sample = true,
         hidden = false,
         deleted_at = null`,
      [item.id, item.kind, item.item, item.category, item.place, item.collect_at],
    );
  }
}
