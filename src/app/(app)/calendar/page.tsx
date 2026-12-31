import { unstable_noStore as noStore } from "next/cache";
import { buildMonthGrid, parseMonthParam, todayYmd } from "@/lib/calendar-month";
import { loadMonthItems } from "@/lib/calendar-query";
import { getSessionUser } from "@/lib/session";
import { MonthCalendar } from "./MonthCalendar";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; day?: string }>;
}) {
  noStore();
  const user = await getSessionUser();
  const params = await searchParams;
  const { year, month } = parseMonthParam(params.month);
  const grid = buildMonthGrid(year, month);
  const items = user ? await loadMonthItems(user.id, grid.rangeStartIso, grid.rangeEndIso) : [];
  const today = todayYmd();
  const requestedDay = params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : null;
  const selectedDay =
    requestedDay && grid.days.some((day) => day.ymd === requestedDay)
      ? requestedDay
      : grid.days.some((day) => day.ymd === today && day.inMonth)
        ? today
        : grid.startYmd;

  return (
    <MonthCalendar
      key={`${year}-${month}-${selectedDay}`}
      year={year}
      month={month}
      days={grid.days}
      items={items}
      today={today}
      selectedDay={selectedDay}
    />
  );
}
