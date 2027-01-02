"use client";

import { useMemo, useState } from "react";
import { CalendarWeekPrompt } from "@/components/CalendarConnect";
import { DateTimePicker } from "@/components/DateTimePicker";
import { ReminderSetup } from "@/components/ReminderSetup";
import { StudyTimer } from "@/components/StudyTimer";
import { googleCalendarUrl } from "@/lib/planner-links";
import { plannerToneStyle } from "@/lib/planner-tone";

export type PlannerItem = {
  id: string;
  title: string;
  kind: string;
  starts_at: string;
  repeat: string;
  notes: string;
  status?: string;
  alerts?: number[];
  synced?: boolean;
};

export type PlannerForm = {
  id: string;
  title: string;
  url: string;
  deadline: string;
  note: string;
  filled: boolean;
};

export type OfficialDate = {
  id: string;
  title: string;
  starts_at: string;
  category: string;
  place: string;
  source_url: string | null;
};

function isLibrary(kind: string) {
  return kind.toLowerCase().includes("library");
}

function isForm(kind: string) {
  return kind.toLowerCase().includes("form");
}

function toneVars(kind: string) {
  const tone = plannerToneStyle(kind);
  return {
    ["--planner-accent" as string]: tone.accent,
    ["--planner-soft" as string]: tone.soft,
  };
}


function startOfDay(value: Date) {
  const next = new Date(value);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function PlannerBoard({
  initial,
  forms: initialForms,
  official,
  feed,
  prefill,
}: {
  initial: PlannerItem[];
  forms: PlannerForm[];
  official: OfficialDate[];
  feed: string;
  prefill?: { title?: string; startsAt?: string; kind?: string; sourceKind?: string; sourceId?: string };
}) {
  const [items, setItems] = useState(initial);
  const [forms, setForms] = useState(initialForms);
  const [view, setView] = useState<"week" | "month">("week");
  const [alerts, setAlerts] = useState<number[]>([60]);
  const [copied, setCopied] = useState(false);

  async function reload() {
    const res = await fetch("/api/planner");
    const data = (await res.json()) as { items: PlannerItem[] };
    setItems(data.items);
  }

  const weekDays = useMemo(() => {
    const start = startOfDay(new Date());
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, []);

  const monthDays = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const count = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Array.from({ length: count }, (_, index) => new Date(first.getFullYear(), first.getMonth(), index + 1));
  }, []);

  function itemsOn(day: Date) {
    return items.filter((item) => startOfDay(new Date(item.starts_at)).getTime() === startOfDay(day).getTime());
  }

  const books = items.filter((item) => isLibrary(item.kind) && item.status !== "returned");
  const openForms = forms.filter((form) => !form.filled);

  function formsOn(day: Date) {
    return openForms.filter((form) => startOfDay(new Date(form.deadline)).getTime() === startOfDay(day).getTime());
  }

  function dayLabel(day: Date, index: number) {
    const label = day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    return index === 0 ? `Today · ${label}` : label;
  }

  function renderDays(days: Date[], testId: string) {
    return (
      <section className="week-stack" data-testid={testId}>
        {days.map((day, index) => {
          const dayItems = itemsOn(day).filter((item) => !isLibrary(item.kind) && !isForm(item.kind));
          const dayBooks = itemsOn(day).filter((item) => isLibrary(item.kind) && item.status !== "returned");
          const dayForms = formsOn(day);
          const empty = dayItems.length === 0 && dayBooks.length === 0 && dayForms.length === 0;
          return (
            <div key={day.toISOString()} className="week-day">
              <div className="eyebrow">{dayLabel(day, testId === "planner-agenda" ? index : -1)}</div>
              <div>
                {dayItems.map((item) => (
                  <article key={item.id} className="week-item" style={toneVars(item.kind)}>
                    <span className="planner-dot" aria-hidden />
                    <div>
                      <strong>{item.title}</strong>
                      <div className="caption muted">
                        {item.kind} · {new Date(item.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                        {item.synced ? " · Synced" : ""}
                      </div>
                      <ReminderSetup googleUrl={googleCalendarUrl(item)} icsHref={`/api/planner/${item.id}?ics=1`} />
                    </div>
                  </article>
                ))}
                {dayBooks.length > 0 ? (
                  <p className="caption muted">Library book due · see Books due</p>
                ) : null}
                {dayForms.length > 0 ? <p className="caption muted">Form due · see Forms to fill</p> : null}
                {empty ? <p className="caption muted">Nothing planned</p> : null}
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <CalendarWeekPrompt />
      <div className="tabs" data-testid="planner-views">
        <button type="button" className={view === "week" ? "on" : ""} onClick={() => setView("week")}>
          Week
        </button>
        <button type="button" className={view === "month" ? "on" : ""} onClick={() => setView("month")}>
          Month
        </button>
      </div>
      <section className="card space" data-testid="planner-feed">
        <div>
          <strong>Private .ics feed</strong>
          <div className="caption muted">Drop this link into Google/Apple/Outlook Calendar and My week shows up there too.</div>
        </div>
        <div className="row">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => {
              const absolute = new URL(feed, window.location.origin).toString();
              void navigator.clipboard?.writeText(absolute).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? "Copied ✓" : "Copy feed link"}
          </button>
          <a className="btn btn-secondary" href={feed} target="_blank" rel="noreferrer">
            Open .ics
          </a>
        </div>
      </section>
      <div className="week-pin" data-testid="planner-pinned">
        <section className="card" data-testid="books-due-pin" style={toneVars("Library book")}>
          <div className="space">
            <div className="eyebrow">Books due</div>
            <span className="caption muted">{books.length} {books.length === 1 ? "book" : "books"}</span>
          </div>
          {books.length === 0 ? <p className="caption muted">No books due</p> : null}
          {books.map((book) => (
            <article key={book.id} className="week-item">
              <span className="planner-dot" aria-hidden />
              <div style={{ flex: 1 }}>
                <strong>{book.title}</strong>
                <div className="caption muted">
                  Library book · due {new Date(book.starts_at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}
                </div>
                {book.status === "overdue" ? <div className="caption" style={{ color: "var(--error)" }}>Overdue · return today</div> : null}
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() =>
                      void fetch(`/api/library/${book.id}`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ action: "returned" }),
                      }).then(() => reload())
                    }
                  >
                    Returned
                  </button>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() => {
                      const dueAt = window.prompt("New due date (YYYY-MM-DD)");
                      if (!dueAt) return;
                      void fetch(`/api/library/${book.id}`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ action: "renewed", dueAt: `${dueAt}T18:00:00+05:30` }),
                      }).then(() => reload());
                    }}
                  >
                    Renewed → new date
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
        <section className="card" data-testid="forms-to-fill" style={toneVars("Form")}>
          <div className="space">
            <div className="eyebrow">Forms to fill</div>
            <span className="caption muted">{openForms.length} {openForms.length === 1 ? "form" : "forms"}</span>
          </div>
          {openForms.length === 0 ? <p className="caption muted">No forms to fill</p> : null}
          {openForms.map((form) => (
            <article key={form.id} className="week-item">
              <span className="planner-dot" aria-hidden />
              <div style={{ flex: 1 }}>
                <strong>{form.title}</strong>
                <div className="caption muted">
                  Form · due {new Date(form.deadline).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  {form.note ? ` · ${form.note}` : ""}
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <a className="btn btn-secondary" href={form.url} target="_blank" rel="noreferrer">
                    Open form
                  </a>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    onClick={() =>
                      void fetch(`/api/forms/${form.id}`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ action: "filled" }),
                      }).then(() => {
                        setForms((current) => current.map((item) => (item.id === form.id ? { ...item, filled: true } : item)));
                      })
                    }
                  >
                    I&apos;ve filled it
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>
      {view === "week"
        ? renderDays(weekDays, "planner-agenda")
        : renderDays(
            monthDays.filter((day) => itemsOn(day).length > 0 || formsOn(day).length > 0),
            "planner-month",
          )}
      {official.length > 0 ? (
        <section className="card" data-testid="official-dates">
          <div className="space">
            <div className="eyebrow">Upcoming official dates</div>
            <span className="caption muted">From VGU academic calendar</span>
          </div>
          {official.map((event) => (
            <article key={event.id} className="week-item" style={toneVars(event.category === "exam" ? "Exam" : "Event")}>
              <span className="planner-dot" aria-hidden />
              <div>
                <strong>{event.title}</strong>
                <div className="caption muted">
                  {event.category === "exam" ? "Exam" : "Event"} · {new Date(event.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  {event.place ? ` · ${event.place}` : ""}
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      <form
        className="card"
        data-testid="planner-form"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fetch("/api/planner", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              title: form.get("title"),
              kind: form.get("kind"),
              startsAt: form.get("startsAt"),
              repeat: form.get("repeat"),
              notes: form.get("notes"),
              alerts,
              sourceKind: prefill?.sourceKind,
              sourceId: prefill?.sourceId,
            }),
          }).then(() => reload());
        }}
      >
        <strong>Add a reminder</strong>
        <input className="field" name="title" defaultValue={prefill?.title} placeholder="Revise Unit 3" aria-label="Reminder title" required />
        <select className="field" name="kind" defaultValue={prefill?.kind || "Study"} aria-label="Reminder type">
          <option>Study</option>
          <option>Assignment/Deadline</option>
          <option>Call</option>
          <option>Event</option>
          <option>Exam</option>
          <option>Library book</option>
          <option>Form</option>
          <option>Other</option>
        </select>
        <DateTimePicker name="startsAt" defaultValue={prefill?.startsAt} ariaLabel="Reminder time" />
        <select className="field" name="repeat" defaultValue="none" aria-label="Reminder repeat">
          <option value="none">Does not repeat</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
        </select>
        <textarea className="field" name="notes" placeholder="Notes" aria-label="Reminder notes" />
        <div className="row">
          {[
            [10, "10 min"],
            [60, "1 hour"],
            [1440, "1 day"],
          ].map(([value, label]) => (
            <label key={String(value)} className="chip">
              <input
                type="checkbox"
                checked={alerts.includes(Number(value))}
                onChange={() =>
                  setAlerts((current) =>
                    current.includes(Number(value))
                      ? current.filter((item) => item !== Number(value))
                      : [...current, Number(value)],
                  )
                }
              />
              {label}
            </label>
          ))}
        </div>
        <button className="btn btn-primary" type="submit">
          Save reminder
        </button>
      </form>
      <StudyTimer />
    </div>
  );
}
