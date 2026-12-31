"use client";

import { useState } from "react";

const OPTIONS = [0, 5, 15, 30, 60, 300];

export function SlowmodeSwitch({ circleId, initial }: { circleId: string; initial: number }) {
  const [seconds, setSeconds] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function save(next: number) {
    setBusy(true);
    const res = await fetch("/api/circles/moderation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ circleId, slowmodeSeconds: next }),
    });
    if (res.ok) setSeconds(next);
    setBusy(false);
  }

  return (
    <label className="slowmode-switch" data-testid="slowmode-switch">
      <span>Slowmode</span>
      <select
        className="field chat-tap"
        value={seconds}
        disabled={busy}
        aria-label="Circle slowmode"
        onChange={(event) => void save(Number(event.target.value))}
      >
        {OPTIONS.map((value) => (
          <option key={value} value={value}>
            {value === 0 ? "Off" : `${value}s`}
          </option>
        ))}
      </select>
    </label>
  );
}
