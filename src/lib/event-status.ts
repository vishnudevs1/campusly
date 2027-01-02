export type EventPhase = "upcoming" | "today" | "live" | "ended";

export function eventPhase(startsAt: string, endsAt: string | null, now = Date.now()): EventPhase {
  const start = new Date(startsAt).getTime();
  const end = endsAt ? new Date(endsAt).getTime() : start + 4 * 60 * 60 * 1000;
  if (now > end) return "ended";
  if (now >= start) return "live";
  const startDay = new Date(startsAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  const nowDay = new Date(now).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  if (startDay === nowDay) return "today";
  return "upcoming";
}

export function eventStatusLabel(startsAt: string, endsAt: string | null, now = Date.now()): string {
  const phase = eventPhase(startsAt, endsAt, now);
  if (phase === "ended") return "Event ended";
  if (phase === "live") return "Happening now";
  if (phase === "today") return "Starts today";
  const delta = new Date(startsAt).getTime() - now;
  const days = Math.floor(delta / 86400000);
  if (days >= 1) return `Starts in ${days} ${days === 1 ? "day" : "days"}`;
  const hours = Math.max(1, Math.round(delta / 3600000));
  return `Starts in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}
