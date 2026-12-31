"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import {
  CALENDAR_KINDS,
  formatDayHeading,
  formatItemTime,
  formatMonthTitle,
  groupItemsByDay,
  kindLabel,
  monthKey,
  shiftMonth,
  type CalendarItem,
  type CalendarItemKind,
  type MonthDay,
} from "@/lib/calendar-month";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const CHIP_LIMIT = 3;

export function MonthCalendar({
  year,
  month,
  days,
  items,
  today,
  selectedDay,
}: {
  year: number;
  month: number;
  days: MonthDay[];
  items: CalendarItem[];
  today: string;
  selectedDay: string;
}) {
  const [activeDay, setActiveDay] = useState(selectedDay);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [rsvps, setRsvps] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of items) {
      if (item.kind === "event" && item.rsvpStatus) initial[item.id] = item.rsvpStatus;
    }
    return initial;
  });

  const grouped = useMemo(() => groupItemsByDay(items, days.map((day) => day.ymd)), [items, days]);
  const monthParam = monthKey(year, month);
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const selectedItems = grouped.get(activeDay) ?? [];
  const sheetDay = openDay ?? activeDay;
  const sheetItems = grouped.get(sheetDay) ?? [];

  function hrefFor(nextMonth: string, day?: string) {
    const params = new URLSearchParams({ month: nextMonth });
    if (day) params.set("day", day);
    return `/calendar?${params.toString()}`;
  }

  function selectDay(ymd: string) {
    setActiveDay(ymd);
    setOpenDay(ymd);
    window.history.replaceState(null, "", hrefFor(monthParam, ymd));
  }

  async function rsvp(eventId: string, status: string) {
    const previous = rsvps[eventId] ?? "";
    setRsvps((current) => ({ ...current, [eventId]: status }));
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "rsvp", eventId, status }),
    });
    if (!res.ok) {
      setRsvps((current) => ({ ...current, [eventId]: previous }));
    }
  }

  return (
    <div className="page page-calendar" data-testid="month-calendar">
      <PageHeader icon="events" tone="events" eyebrow="Asia/Kolkata · week starts Monday" title="Calendar" />
      <div className="cal-toolbar">
        <h2 className="h2 cal-month-title" data-testid="calendar-month-title">
          {formatMonthTitle(year, month)}
        </h2>
        <div className="cal-nav">
          <a className="btn btn-secondary cal-nav-btn" href={`/api/calendar/month?month=${monthParam}`}>
            Export .ics
          </a>
          <Link className="btn btn-secondary cal-nav-btn" href={hrefFor(monthKey(prev.year, prev.month))} aria-label="Previous month">
            <ChevronLeft size={18} />
          </Link>
          <Link className="btn btn-secondary cal-nav-btn" href="/calendar" data-testid="calendar-today">
            Today
          </Link>
          <Link className="btn btn-secondary cal-nav-btn" href={hrefFor(monthKey(next.year, next.month))} aria-label="Next month">
            <ChevronRight size={18} />
          </Link>
        </div>
      </div>
      <div className="cal-legend" aria-label="Calendar types">
        {CALENDAR_KINDS.map((kind) => (
          <span key={kind} className={`cal-legend-item cal-kind-${kind}`}>
            <span className="cal-dot" />
            {kindLabel(kind)}
          </span>
        ))}
      </div>
      <div className="cal-weekdays">
        {WEEKDAYS.map((label) => (
          <div key={label} className="caption muted">
            {label}
          </div>
        ))}
      </div>
      <div className="cal-grid" data-testid="calendar-grid">
        {days.map((day) => {
          const dayItems = grouped.get(day.ymd) ?? [];
          const extra = Math.max(0, dayItems.length - CHIP_LIMIT);
          return (
            <button
              key={day.ymd}
              type="button"
              className={[
                "cal-day",
                day.inMonth ? "" : "cal-day-out",
                day.ymd === today ? "cal-day-today" : "",
                day.ymd === activeDay || day.ymd === openDay ? "cal-day-selected" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              data-testid={`cal-day-${day.ymd}`}
              aria-label={`${formatDayHeading(day.ymd)}${dayItems.length ? `, ${dayItems.length} items` : ""}`}
              aria-pressed={day.ymd === activeDay || day.ymd === openDay}
              onClick={() => selectDay(day.ymd)}
            >
              <span className="cal-day-num">{day.day}</span>
              <span className="cal-dots" aria-hidden>
                {uniqueKinds(dayItems).map((kind) => (
                  <span key={kind} className={`cal-dot cal-kind-${kind}`} />
                ))}
              </span>
              <span className="cal-chips">
                {dayItems.slice(0, CHIP_LIMIT).map((item) => (
                  <span
                    key={`${item.kind}-${item.id}`}
                    className={`cal-chip cal-kind-${item.kind}${item.kind === "event" && rsvps[item.id] ? " cal-chip-rsvp" : ""}`}
                  >
                    {item.title}
                  </span>
                ))}
                {extra > 0 ? <span className="cal-more">+{extra} more</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <section className={`cal-agenda card${openDay ? " cal-agenda-behind" : ""}`} data-testid="cal-day-panel">
        <DayItems
          ymd={activeDay}
          items={selectedItems}
          rsvps={rsvps}
          onRsvp={rsvp}
        />
      </section>
      {openDay ? (
        <div className="cal-sheet-back" onClick={() => setOpenDay(null)}>
          <div
            className="cal-sheet card"
            data-testid="cal-day-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={formatDayHeading(openDay)}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="space">
              <strong>{formatDayHeading(openDay)}</strong>
              <button className="btn btn-ghost cal-nav-btn" type="button" onClick={() => setOpenDay(null)}>
                Close
              </button>
            </div>
            <DayItems ymd={sheetDay} items={sheetItems} rsvps={rsvps} onRsvp={rsvp} showHeading={false} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function uniqueKinds(items: CalendarItem[]): CalendarItemKind[] {
  return CALENDAR_KINDS.filter((kind) => items.some((item) => item.kind === kind));
}

function DayItems({
  ymd,
  items,
  rsvps,
  onRsvp,
  showHeading = true,
}: {
  ymd: string;
  items: CalendarItem[];
  rsvps: Record<string, string>;
  onRsvp: (eventId: string, status: string) => Promise<void>;
  showHeading?: boolean;
}) {
  return (
    <div className="cal-day-items">
      {showHeading ? <div className="eyebrow">{formatDayHeading(ymd)}</div> : null}
      {items.length === 0 ? (
        <p className="muted">Nothing on this day.</p>
      ) : (
        items.map((item) => {
          const mine = item.kind === "event" ? rsvps[item.id] : null;
          return (
            <article
              key={`${item.kind}-${item.id}`}
              className={`cal-item cal-kind-${item.kind}${mine ? " cal-item-rsvp" : ""}`}
              data-testid={`cal-item-${item.kind}-${item.id}`}
            >
              <Link href={item.href} className="cal-item-link">
                <span className={`cal-dot cal-kind-${item.kind}`} />
                <span>
                  <strong>{item.title}</strong>
                  <span className="caption muted">
                    {kindLabel(item.kind)} · {formatItemTime(item)}
                    {item.meta ? ` · ${item.meta}` : ""}
                    {mine ? ` · ${mine === "going" ? "Going" : "Interested"}` : ""}
                  </span>
                </span>
              </Link>
              {item.kind === "event" ? (
                <div className="cal-rsvp">
                  <button
                    type="button"
                    className={`btn ${mine === "going" ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => void onRsvp(item.id, "going")}
                  >
                    {mine === "going" ? "✓ Going" : "Going"}
                  </button>
                  <button
                    type="button"
                    className={`btn ${mine === "interested" ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => void onRsvp(item.id, "interested")}
                  >
                    Interested
                  </button>
                </div>
              ) : null}
            </article>
          );
        })
      )}
    </div>
  );
}
