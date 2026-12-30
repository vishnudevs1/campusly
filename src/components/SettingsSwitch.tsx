"use client";

import { useState } from "react";

export function SettingsSwitch({ label, defaultOn = true }: { label: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="space">
      <span id={`switch-${label}`}>{label}</span>
      <button
        type="button"
        className="nr-switch"
        role="switch"
        aria-checked={on}
        aria-labelledby={`switch-${label}`}
        aria-label={label}
        data-testid="settings-switch"
        onClick={() => setOn((value) => !value)}
      >
        <span />
      </button>
    </div>
  );
}
