"use client";

import { useEffect, useState } from "react";

export function StudyTimer() {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [left, setLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          const next = mode === "focus" ? "break" : "focus";
          setMode(next);
          setRunning(false);
          return next === "focus" ? 25 * 60 : 5 * 60;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode]);

  const minutes = String(Math.floor(left / 60)).padStart(2, "0");
  const seconds = String(left % 60).padStart(2, "0");

  return (
    <section className="card" data-testid="study-timer" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="eyebrow">Study timer</div>
      <strong className="h2 mono">
        {minutes}:{seconds}
      </strong>
      <div className="caption muted">{mode === "focus" ? "Focus · 25 min" : "Break · 5 min"}</div>
      <div className="row">
        <button className="btn btn-primary" type="button" onClick={() => setRunning((value) => !value)}>
          {running ? "Pause" : "Start"}
        </button>
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => {
            setRunning(false);
            setMode("focus");
            setLeft(25 * 60);
          }}
        >
          Reset
        </button>
      </div>
    </section>
  );
}
