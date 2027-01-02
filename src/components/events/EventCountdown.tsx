"use client";

import { useEffect, useState } from "react";
import { eventStatusLabel } from "@/lib/event-status";

export function EventCountdown({
  startsAt,
  endsAt,
  initial,
}: {
  startsAt: string;
  endsAt: string | null;
  initial: string;
}) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const tick = () => setLabel(eventStatusLabel(startsAt, endsAt));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [startsAt, endsAt]);
  return <span className="ev-countdown">{label}</span>;
}
