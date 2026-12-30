"use client";

export function InstallPrompt({
  onInstall,
  onDismiss,
}: {
  onInstall: () => void;
  onDismiss: () => void;
}) {
  return (
    <section className="nr nr-card nr-sheet nr-install" aria-label="Add Campusly to home screen" data-testid="install-banner">
      <div className="nr-grab" />
      <div className="nr-row" style={{ alignItems: "flex-start", gap: 14 }}>
        <svg className="nr-mascot" viewBox="0 0 256 256" width="64" height="64" aria-hidden>
          <use href="/art/mascot-sprite.svg#mascot-wink" />
        </svg>
        <div className="nr-grow" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="nr-title" style={{ font: "600 20px/25px var(--font-display)" }}>
            Add Campusly to home screen
          </div>
          <div>
            <span className="nr-tag nr-success">Adds to your home screen in a second</span>
          </div>
          <div className="nr-meta">Opens straight from your home screen, with your saved notes offline.</div>
        </div>
        <button type="button" className="nr-btn icon" aria-label="Dismiss install prompt" onClick={onDismiss}>
          ×
        </button>
      </div>
      <div className="nr-row">
        <button type="button" className="nr-btn primary fill" onClick={onInstall}>
          Add to home screen
        </button>
        <button type="button" className="nr-btn ghost" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </section>
  );
}
