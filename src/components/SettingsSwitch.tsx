"use client";

export function SettingsSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="space">
      <span id={`switch-${label}`}>{label}</span>
      <button
        type="button"
        className="nr-switch"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`switch-${label}`}
        aria-label={label}
        data-testid="settings-switch"
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}
