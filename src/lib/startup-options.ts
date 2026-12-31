export const STARTUP_CATEGORIES = [
  "AgriTech",
  "EdTech",
  "HealthTech",
  "AI / SaaS",
  "Campus",
  "Logistics",
  "Commerce",
  "CleanTech",
] as const;

export const STARTUP_STAGES = ["Idea", "MVP", "Live", "Funded"] as const;

export const STARTUP_STATUSES = ["pending", "approved", "changes_requested", "rejected"] as const;

export type StartupCategory = (typeof STARTUP_CATEGORIES)[number];
export type StartupStage = (typeof STARTUP_STAGES)[number];
export type StartupStatus = (typeof STARTUP_STATUSES)[number];
