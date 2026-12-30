import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { parseAudience, saveSnippetAudience } from "@/lib/audience";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { invalidatePublicSnapshot } from "@/lib/public-snapshot";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`snip:${user.id}`, 10, 60))) return tooMany();
  if (!(await rateLimit(`snip-ip:${clientIp(request)}`, 30, 60))) return tooMany();
  const body = (await request.json()) as {
    title?: string;
    language?: string;
    code?: string;
    description?: string;
    linkedNoteId?: string;
    visibility?: string;
    recipientIds?: string[];
    batches?: string[];
    groupIds?: string[];
  };
  const title = (body.title ?? "").trim();
  const code = (body.code ?? "").trim();
  if (!title || !code) return NextResponse.json({ error: "Title and code required" }, { status: 400 });
  const college = collegeIdOf(user as { college_id?: string });
  const id = `snip-${crypto.randomUUID()}`;
  await sql(
    `insert into snippets (id, author_id, title, language, code, description, college_id, linked_note_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, user.id, title, body.language || "TypeScript", code, body.description ?? "", college, body.linkedNoteId || null],
  );
  await sql(
    `insert into conversations (id, kind, item_kind, item_id, title, college_id) values ($1, 'thread', 'snippet', $2, $3, $4)`,
    [`thread-${id}`, id, title, college],
  );
  await saveSnippetAudience(id, user, parseAudience(body));
  invalidatePublicSnapshot();
  return NextResponse.json({ id });
}
