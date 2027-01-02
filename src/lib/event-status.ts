export type EventPhase = "upcoming" | "today" | "live" | "ended";

function istDay(value: string | number): string {
  return new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function eventPhase(startsAt: string, endsAt: string | null, now = Date.now()): EventPhase {
  const start = new Date(startsAt).getTime();
  const startDay = istDay(startsAt);
  const nowDay = istDay(now);
  if (endsAt) {
    const end = new Date(endsAt).getTime();
    if (now > end) return "ended";
    if (now >= start) return "live";
  } else if (nowDay > startDay) {
    return "ended";
  } else if (now >= start) {
    return "live";
  }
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
