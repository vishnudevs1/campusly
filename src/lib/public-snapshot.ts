import { sqlAs } from "@/lib/db";
import { UNIFEST_PROGRAMME } from "@/seed/vgu-events";

const publicSql = <T,>(text: string, params: unknown[] = []) => sqlAs<T>(null, text, params);

export const PUBLIC_REVALIDATE_SECONDS = 30;

type PublicEvent = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  campus: string;
  category: string;
  host: string | null;
  source_url: string | null;
  multi_day: boolean;
  days: Array<{ id: string; day_date: string; label: string; summary: string }>;
  slots: Array<{ id: string; day_id: string; time_label: string; title: string; venue: string; detail: string }>;
  venues: Array<{ id: string; name: string; detail: string }>;
  photos: Array<{ id: string; image_url: string | null; upload_id: string | null; caption: string }>;
  programme: readonly string[];
};

type PublicNote = {
  id: string;
  title: string;
  body: string;
  author: string;
  pages: number;
  rating: string;
  saves: number;
  file_id: string | null;
};

type PublicSnippet = {
  id: string;
  title: string;
  code: string;
  language: string;
  author: string;
};

type Snapshot = {
  loadedAt: number;
  events: Map<string, PublicEvent>;
  notes: Map<string, PublicNote>;
  snippets: Map<string, PublicSnippet>;
};

const store = globalThis as unknown as {
  publicSnapshot?: Snapshot;
  publicSnapshotLoad?: Promise<Snapshot>;
  publicDbReads?: number;
};

export function publicDbReads() {
  return store.publicDbReads ?? 0;
}

async function loadSnapshot(): Promise<Snapshot> {
  store.publicDbReads = (store.publicDbReads ?? 0) + 1;
  const events = await publicSql<Omit<PublicEvent, "days" | "slots" | "venues" | "photos" | "programme">>(
    `select id, title, description, starts_at, ends_at, place, campus, category, host, source_url, multi_day
     from events where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false`,
  );
  const days = await publicSql<{ id: string; event_id: string; day_date: string; label: string; summary: string }>(
    "select id, event_id, day_date::text as day_date, label, summary from event_days order by sort_order, day_date",
  );
  const slots = await publicSql<{
    id: string;
    event_id: string;
    day_id: string;
    time_label: string;
    title: string;
    venue: string;
    detail: string;
  }>("select id, event_id, day_id, time_label, title, venue, detail from event_slots order by sort_order");
  const venues = await publicSql<{ id: string; event_id: string; name: string; detail: string }>(
    "select id, event_id, name, detail from event_venues order by sort_order",
  );
  const photos = await publicSql<{
    id: string;
    event_id: string;
    image_url: string | null;
    upload_id: string | null;
    caption: string;
  }>("select id, event_id, image_url, upload_id, caption from event_photos order by created_at desc");
  const notes = await publicSql<PublicNote>(
    `select n.id, n.title, n.body, n.pages, n.rating, n.saves, n.file_id, u.name as author
     from notes n join users u on u.id = n.author_id
     where n.visibility = 'everyone' and n.deleted_at is null and n.hidden = false`,
  );
  const snippets = await publicSql<PublicSnippet>(
    `select s.id, s.title, s.code, s.language, u.name as author
     from snippets s join users u on u.id = s.author_id
     where s.visibility = 'everyone' and s.deleted_at is null and s.hidden = false`,
  );

  const eventMap = new Map<string, PublicEvent>();
  for (const event of events) {
    eventMap.set(event.id, {
      ...event,
      days: days.filter((day) => day.event_id === event.id),
      slots: slots.filter((slot) => slot.event_id === event.id),
      venues: venues.filter((venue) => venue.event_id === event.id),
      photos: photos.filter((photo) => photo.event_id === event.id),
      programme: event.id === "evt-unifest" ? UNIFEST_PROGRAMME : [],
    });
  }

  return {
    loadedAt: Date.now(),
    events: eventMap,
    notes: new Map(notes.map((note) => [note.id, note])),
    snippets: new Map(snippets.map((snippet) => [snippet.id, snippet])),
  };
}

export async function getPublicSnapshot(): Promise<Snapshot> {
  const fresh = store.publicSnapshot;
  if (fresh && Date.now() - fresh.loadedAt < PUBLIC_REVALIDATE_SECONDS * 1000) return fresh;
  const building =
    process.env.npm_lifecycle_event === "build" ||
    process.env.NEXT_PHASE === "phase-production-build";
  store.publicSnapshotLoad ??= loadSnapshot()
    .catch((error: unknown) => {
      if (!building) throw error;
      console.warn("public snapshot unavailable during build; pages render on demand");
      return {
        loadedAt: Date.now(),
        events: new Map(),
        notes: new Map(),
        snippets: new Map(),
      } satisfies Snapshot;
    })
    .then((snapshot) => {
      store.publicSnapshot = snapshot;
      return snapshot;
    })
    .finally(() => {
      store.publicSnapshotLoad = undefined;
    });
  if (fresh) {
    void store.publicSnapshotLoad;
    return fresh;
  }
  return store.publicSnapshotLoad;
}

export async function getPublicEvent(id: string) {
  return (await getPublicSnapshot()).events.get(id) ?? null;
}

export async function getPublicNote(id: string) {
  return (await getPublicSnapshot()).notes.get(id) ?? null;
}

export async function getPublicSnippet(id: string) {
  return (await getPublicSnapshot()).snippets.get(id) ?? null;
}

export function invalidatePublicSnapshot() {
  store.publicSnapshot = undefined;
}
