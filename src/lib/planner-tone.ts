export const PLANNER_TONES = ["study", "call", "event", "assignment", "exam", "personal", "library", "form"] as const;
export type PlannerTone = (typeof PLANNER_TONES)[number];

export function plannerTone(kind: string): PlannerTone {
  const value = kind.trim().toLowerCase();
  if (value.startsWith("study")) return "study";
  if (value.startsWith("call")) return "call";
  if (value.startsWith("event")) return "event";
  if (value.includes("assignment") || value.includes("deadline")) return "assignment";
  if (value.startsWith("exam")) return "exam";
  if (value.includes("library")) return "library";
  if (value.includes("form")) return "form";
  return "personal";
}

export function plannerToneStyle(kind: string): { accent: string; soft: string } {
  const tone = plannerTone(kind);
  return {
    accent: `var(--color-planner-${tone})`,
    soft: `var(--color-planner-${tone}-soft)`,
  };
}
