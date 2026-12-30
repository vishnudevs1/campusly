export type AppStage = "pilot" | "preview" | "launch";

export function appStage(): AppStage {
  const value = (process.env.APP_STAGE ?? "").trim().toLowerCase();
  if (value === "launch" || value === "preview" || value === "pilot") return value;
  return "pilot";
}

export function pilotGateEnabled() {
  return appStage() !== "launch";
}

export function envPilotEmails() {
  return (process.env.PILOT_INVITE_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}
