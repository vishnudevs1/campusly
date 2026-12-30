export function googleCalendarUrl(item: { title: string; starts_at: string; notes?: string }) {
  const start = new Date(item.starts_at);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const stamp = (value: Date) => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: item.title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: item.notes || "Campusly reminder",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
