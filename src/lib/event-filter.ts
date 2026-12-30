export const EVENT_CHIPS = ["All VGU", "Hackathons", "Tech", "Cultural", "Workshops", "Unofficial"] as const;
export type EventChip = (typeof EVENT_CHIPS)[number];

export function eventMatchesChip(
  event: { category: string; official: boolean },
  chip: string,
) {
  if (!chip || chip === "All VGU") return true;
  if (chip === "Unofficial") return !event.official;
  return event.category.toLowerCase() === chip.toLowerCase();
}
