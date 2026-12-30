export const REPORT_CATEGORIES = [
  "spam",
  "harassment",
  "inaccurate",
  "intimate/non-consensual",
  "impersonation",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const PRIORITY_CATEGORIES = new Set<string>(["intimate/non-consensual", "impersonation"]);

export function isReportCategory(value: string): value is ReportCategory {
  return (REPORT_CATEGORIES as readonly string[]).includes(value);
}

export const GRIEVANCE_PENDING = "Grievance officer: being appointed";

export function grievanceOfficer() {
  const name = process.env.GRIEVANCE_OFFICER_NAME?.trim() || "";
  const email = process.env.GRIEVANCE_OFFICER_EMAIL?.trim() || "";
  const appointed = Boolean(name && email);
  return {
    appointed,
    name: appointed ? name : "",
    email: appointed ? email : "",
    label: appointed ? `Grievance officer: ${name} · ${email}` : GRIEVANCE_PENDING,
  };
}

export function launchGrievanceReady() {
  if (process.env.NODE_ENV !== "production") return true;
  if ((process.env.APP_STAGE ?? "").trim().toLowerCase() !== "launch") return true;
  const officer = grievanceOfficer();
  return officer.appointed;
}

export function assertLaunchReady() {
  if (!launchGrievanceReady()) {
    throw new Error("APP_STAGE=launch requires GRIEVANCE_OFFICER_NAME and GRIEVANCE_OFFICER_EMAIL");
  }
}

export function ticketId(now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  return `GRV-${stamp}-${crypto.randomUUID().slice(0, 8)}`;
}

export function slaState(input: {
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  priority: boolean;
}) {
  const created = new Date(input.created_at).getTime();
  const ackDue = created + 24 * 60 * 60 * 1000;
  const resolveDue = created + 15 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  return {
    acknowledgeWithinHours: 24,
    resolveWithinDays: 15,
    acknowledged: Boolean(input.acknowledged_at),
    resolved: Boolean(input.resolved_at),
    ackOverdue: !input.acknowledged_at && now > ackDue,
    resolveOverdue: !input.resolved_at && now > resolveDue,
    takedownHours: input.priority ? 24 : null,
  };
}
