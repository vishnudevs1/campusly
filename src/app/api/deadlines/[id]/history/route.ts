import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const rows = await sql(
    `select e.*, u.name as editor from deadline_edits e join users u on u.id = e.editor_id
     where e.deadline_id = $1 order by e.created_at desc limit 20`,
    [id],
  );
  return NextResponse.json({ items: rows });
}
