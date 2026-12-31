import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { buildMonthGrid, monthIcs, parseMonthParam } from "@/lib/calendar-month";
import { loadMonthItems } from "@/lib/calendar-query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const url = new URL(request.url);
  const { year, month } = parseMonthParam(url.searchParams.get("month") ?? undefined);
  const grid = buildMonthGrid(year, month);
  const items = await loadMonthItems(user.id, grid.rangeStartIso, grid.rangeEndIso);
  return new NextResponse(monthIcs(items), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="campusly-${grid.startYmd.slice(0, 7)}.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
