import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { batchLabel } from "@/lib/audience";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  const like = `%${q}%`;
  const people = await sql<{
    id: string;
    name: string;
    branch: string | null;
    semester: number | null;
    section: string | null;
  }>(
    `select id, name, branch, semester, section from users
     where college_id = 'col-vgu' and id <> $1
       and ($2 = '' or name ilike $3 or branch ilike $3 or section ilike $3
            or (branch || ' Sem ' || semester::text || ' Sec ' || section) ilike $3)
     order by name
     limit 20`,
    [user.id, q, like],
  );
  const batches = [
    ...new Set(
      people.map((person) => batchLabel(person)).concat(
        q
          ? []
          : [],
      ),
    ),
  ];
  const allBatches = await sql<{ branch: string; semester: number; section: string }>(
    `select distinct branch, semester, section from users
     where college_id = 'col-vgu' and branch is not null
       and ($1 = '' or (branch || ' Sem ' || semester::text || ' Sec ' || section) ilike $2)
     order by branch, semester, section`,
    [q, like],
  );
  return NextResponse.json({
    people: people.map((person) => ({ ...person, batch: batchLabel(person) })),
    batches: allBatches.map((row) => batchLabel(row)).filter((label) => batches.includes(label) || q === "" || label.toLowerCase().includes(q.toLowerCase())),
  });
}
