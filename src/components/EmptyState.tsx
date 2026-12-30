export function EmptyState({
  title,
  body,
  mood = "sleepy",
  action,
}: {
  title: string;
  body: string;
  mood?: "sleepy" | "curious" | "happy" | "typing";
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state" data-testid="empty-state">
      <svg className="empty-mascot" viewBox="0 0 256 256" aria-hidden>
        <use href={`/art/mascot-sprite.svg#mascot-${mood}`} />
      </svg>
      <strong>{title}</strong>
      <p className="muted">{body}</p>
      {action}
    </div>
  );
}
