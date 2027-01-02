"use client";

import { useEffect, useRef, useState } from "react";
import {
  calendarCells,
  friendlyLabel,
  istNow,
  MONTH_NAMES,
  normalizeInitial,
  presetValue,
  quickPicks,
  toInputValue,
  toParts,
  type DateParts,
} from "@/lib/date-picker";

export function DateTimePicker({
  name,
  defaultValue,
  ariaLabel,
  onChange,
}: {
  name: string;
  defaultValue?: string;
  ariaLabel: string;
  onChange?: (value: string) => void;
}) {
  const initial = normalizeInitial(defaultValue) ?? presetValue();
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const parts = toParts(initial) ?? toParts(presetValue())!;
    return { year: parts.year, month: parts.month };
  });
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const parts = toParts(value) ?? toParts(presetValue())!;
  const selectedDate = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
  const cells = calendarCells(cursor.year, cursor.month);
  const today = istNow();

  function update(next: string) {
    setValue(next);
    onChange?.(next);
  }

  function pickDate(date: string) {
    const [year, month, day] = date.split("-").map(Number);
    update(toInputValue({ year: year!, month: month!, day: day!, hour: parts.hour, minute: parts.minute }));
  }

  function pickTime(next: Partial<Pick<DateParts, "hour" | "minute">>) {
    update(toInputValue({ ...parts, ...next }));
  }

  function moveMonth(delta: number) {
    const date = new Date(Date.UTC(cursor.year, cursor.month - 1 + delta, 1));
    setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 });
  }

  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  const suffix = parts.hour >= 12 ? "PM" : "AM";

  return (
    <div className="dtp" ref={wrapRef}>
      <input type="hidden" name={name} value={`${value}:00+05:30`} />
      <button
        type="button"
        className="field dtp-trigger"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid={`dtp-${name}`}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{friendlyLabel(value)}</span>
        <span className="dtp-caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open ? (
        <div className="dtp-pop" role="dialog" aria-label={`Pick ${ariaLabel.toLowerCase()}`}>
          <div className="dtp-quick">
            {quickPicks().map((pick) => (
              <button
                key={pick.label}
                type="button"
                className={`chip ${value === pick.value ? "chip-on" : ""}`}
                onClick={() => {
                  update(pick.value);
                  const next = toParts(pick.value)!;
                  setCursor({ year: next.year, month: next.month });
                }}
              >
                {pick.label}
              </button>
            ))}
          </div>
          <div className="dtp-head">
            <button type="button" className="dtp-nav" aria-label="Previous month" onClick={() => moveMonth(-1)}>
              ‹
            </button>
            <strong>
              {MONTH_NAMES[cursor.month - 1]} {cursor.year}
            </strong>
            <button type="button" className="dtp-nav" aria-label="Next month" onClick={() => moveMonth(1)}>
              ›
            </button>
          </div>
          <div className="dtp-grid">
            {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
              <span key={index} className="dtp-dow">
                {day}
              </span>
            ))}
            {cells.map((cell, index) =>
              cell ? (
                <button
                  key={cell.date}
                  type="button"
                  className={`dtp-day ${cell.date === selectedDate ? "on" : ""} ${
                    cell.date === `${today.year}-${String(today.month).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`
                      ? "today"
                      : ""
                  }`}
                  aria-pressed={cell.date === selectedDate}
                  aria-label={`${cell.day} ${MONTH_NAMES[cursor.month - 1]} ${cursor.year}`}
                  onClick={() => pickDate(cell.date)}
                >
                  {cell.day}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
          <div className="dtp-time">
            <span className="label">Time</span>
            <div className="dtp-time-row">
              <select
                className="field dtp-select"
                aria-label="Hour"
                value={hour12}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  const hour = suffix === "PM" ? (next === 12 ? 12 : next + 12) : next === 12 ? 0 : next;
                  pickTime({ hour });
                }}
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
              <span aria-hidden="true">:</span>
              <select
                className="field dtp-select"
                aria-label="Minute"
                value={parts.minute}
                onChange={(event) => pickTime({ minute: Number(event.target.value) })}
              >
                {Array.from({ length: 60 }, (_, minute) => minute).map((minute) => (
                  <option key={minute} value={minute}>
                    {String(minute).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <select
                className="field dtp-select"
                aria-label="AM or PM"
                value={suffix}
                onChange={(event) => {
                  const next = event.target.value;
                  if (next === suffix) return;
                  const adjusted =
                    next === "PM" ? (hour12 === 12 ? 12 : hour12 + 12) : hour12 === 12 ? 0 : hour12;
                  pickTime({ hour: adjusted });
                }}
              >
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
              <button type="button" className="btn btn-primary dtp-done" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
