export function SyncedTick({ synced }: { synced?: boolean }) {
  if (!synced) return null;
  return (
    <span className="caption" data-testid="calendar-synced" title="Synced to Google Calendar">
      ✓ synced
    </span>
  );
}
