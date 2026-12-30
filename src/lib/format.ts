export function timeAgo(iso: string | Date): string {
  const then = new Date(iso).getTime();
  const delta = Date.now() - then;
  const mins = Math.max(0, Math.round(delta / 60000));
  if (mins < 60) return `${mins || 1}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function formatEventSpan(startsAt: string, endsAt: string | null): string {
  const start = new Date(startsAt);
  const startLabel = start.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  if (!endsAt) return formatEventWhen(startsAt);
  const end = new Date(endsAt);
  const sameDay =
    start.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) ===
    end.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  if (sameDay) return formatEventWhen(startsAt);
  const endLabel = end.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return `${startLabel} – ${endLabel}`;
}

export function formatEventWhen(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function formatDayHeading(iso: string): { label: string; sub: string } {
  const date = new Date(iso);
  const today = new Date();
  const sameDay =
    date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) ===
    today.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  const label = sameDay
    ? "Today"
    : date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      });
  const days = Math.round((date.getTime() - today.getTime()) / 86400000);
  const sub = sameDay
    ? date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      })
    : `In ${Math.max(days, 0)} days`;
  return { label, sub };
}
