import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sqlAs } from "@/lib/db";
import { LIBRARY_DEFAULT, libraryLoanDays, prefillLibrarySlip } from "@/lib/library";
import { saveAlerts } from "@/lib/planner";

export async function GET() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const items = await sqlAs(
    { id: user.id, role: user.role || "student" },
    `select id, title, starts_at, status, book_title, library_name, issued_at
     from planner_items where user_id = $1 and kind = 'Library book' order by starts_at`,
    [user.id],
  );
  const overdue = items.filter((item) => (item as { status: string }).status === "overdue").length;
  return NextResponse.json({ items, overdue, loanDays: libraryLoanDays() });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Slip photo required" }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    const prefill = await prefillLibrarySlip(bytes, file.type || "image/jpeg");
    return NextResponse.json(prefill);
  }
  const body = (await request.json()) as {
    title?: string;
    dueAt?: string;
    issuedAt?: string;
    library?: string;
  };
  const title = (body.title ?? "").trim();
  if (!title) return NextResponse.json({ error: "Book title required" }, { status: 400 });
  let dueAt = body.dueAt;
  if (!dueAt && libraryLoanDays() && body.issuedAt) {
    dueAt = new Date(new Date(body.issuedAt).getTime() + libraryLoanDays()! * 86400000).toISOString();
  }
  if (!dueAt) return NextResponse.json({ error: "Due date required" }, { status: 400 });
  const id = `pl-${crypto.randomUUID()}`;
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into planner_items (id, user_id, title, kind, starts_at, notes, book_title, library_name, issued_at, status)
     values ($1,$2,$3,'Library book',$4,'',$3,$5,$6,'active')`,
    [id, user.id, title, dueAt, body.library || LIBRARY_DEFAULT, body.issuedAt || null],
  );
  await saveAlerts(id, [2880, 0]);
  return NextResponse.json({ id, needsConfirm: true });
}
