export type EventArtTone = "coral" | "sky" | "lilac" | "lime" | "sun";

const TONES: Record<string, EventArtTone> = {
  hackathons: "coral",
  hackathon: "coral",
  tech: "sky",
  cultural: "lilac",
  culture: "lilac",
  workshops: "lime",
  workshop: "lime",
  meetup: "sun",
  "study group": "sun",
  "fest side event": "sun",
  campus: "sky",
};

export function eventTone(category: string): EventArtTone {
  return TONES[category.trim().toLowerCase()] ?? "lilac";
}

function initialOf(title: string): string {
  const word = title.trim().split(/\s+/).find((part) => /[a-z0-9]/i.test(part)) ?? title;
  return word.slice(0, 1).toUpperCase();
}

export function EventArt({
  title,
  category,
  startsAt,
  size = "card",
}: {
  title: string;
  category: string;
  startsAt: string;
  size?: "card" | "hero" | "rail" | "mini";
}) {
  const date = new Date(startsAt);
  const day = date.toLocaleDateString("en-IN", { day: "2-digit", timeZone: "Asia/Kolkata" });
  const month = date.toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" }).toUpperCase();
  const tone = eventTone(category);
  return (
    <div className={`ev-art ev-art-${size}`} data-tone={tone} aria-hidden="true">
      <span className="ev-art-orb" />
      <span className="ev-art-dots" />
      <span className="ev-art-initial">{initialOf(title)}</span>
      <span className="ev-art-date">
        <b>{day}</b>
        <i>{month}</i>
      </span>
      {size === "card" || size === "hero" ? <span className="ev-art-category">{category}</span> : null}
    </div>
  );
}
