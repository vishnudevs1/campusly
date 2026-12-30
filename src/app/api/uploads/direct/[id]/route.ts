import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { putLocalObject, verifyUpload } from "@/lib/storage";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const expires = Number(url.searchParams.get("expires"));
  const token = url.searchParams.get("token") ?? "";
  if (!(await verifyUpload(id, expires, token))) {
    return NextResponse.json({ error: "Upload ticket expired" }, { status: 401 });
  }
  const tickets = await sql<{ mime: string; size: number; file_name: string; owner_id: string; kind: string; college_id: string }>(
    "select mime, size, file_name, owner_id, kind, college_id from upload_tickets where id = $1",
    [id],
  );
  const ticket = tickets[0];
  if (!ticket) return NextResponse.json({ error: "Unknown upload" }, { status: 404 });
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > ticket.size + 1024) {
    return NextResponse.json({ error: "File larger than signed size" }, { status: 400 });
  }
  await putLocalObject(id, bytes);
  await sql(
    `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, storage_key, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'ready')
     on conflict (id) do update set bytes = excluded.bytes, status = 'ready'`,
    [id, ticket.owner_id, ticket.mime, ticket.file_name, bytes, bytes.length, ticket.kind, ticket.college_id, id],
  );
  return NextResponse.json({ ok: true, id });
}
