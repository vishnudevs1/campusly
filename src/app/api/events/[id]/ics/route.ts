import { sql } from "@/lib/db";
import { eventIcs } from "@/lib/ics";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const rows = await sql<{
    id: string;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string | null;
    place: string;
  }>("select id, title, description, starts_at, ends_at, place from events where id = $1", [id]);
  const event = rows[0];
  if (!event) return new Response("Not found", { status: 404 });
  return new Response(eventIcs(event), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${event.id}.ics"`,
      "cache-control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
