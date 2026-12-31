export const STARTUP_CATEGORIES = [
  "EdTech",
  "FinTech",
  "Health",
  "Climate",
  "Consumer",
  "DevTools",
  "Campus",
  "Other",
] as const;

export const STARTUP_STAGES = ["Idea", "Prototype", "MVP", "Revenue", "Scaling"] as const;

export type StartupCategory = (typeof STARTUP_CATEGORIES)[number];
export type StartupStage = (typeof STARTUP_STAGES)[number];
