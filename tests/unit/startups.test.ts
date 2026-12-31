import { describe, expect, it } from "vitest";
import { StartupApproval, StartupInput, StartupLinks, StartupMembers } from "@/lib/startups";

const valid = {
  name: "MedSlot",
  oneLiner: "Zero-wait clinic appointment booking for Jaipur clinics",
  description: "Live queue tokens and WhatsApp reminders for neighbourhood clinics.",
  stage: "MVP",
  category: "HealthTech",
  website: "https://medslot.example",
  contact: "founders@medslot.example",
  hiring: false,
  founders: "Ishaan Jain (B.Tech CSE '26)",
  openRoles: [],
};

describe("startup validation", () => {
  it("accepts a complete student submission", () => {
    expect(StartupInput.parse(valid).success).toBe(true);
  });

  it("rejects a one-liner longer than 90 characters", () => {
    expect(StartupInput.parse({ ...valid, oneLiner: "x".repeat(91) }).success).toBe(false);
  });

  it("rejects unknown stages and domains", () => {
    expect(StartupInput.parse({ ...valid, stage: "Prototype" }).success).toBe(false);
    expect(StartupInput.parse({ ...valid, category: "Consumer" }).success).toBe(false);
  });

  it("requires a contact email or http(s) link", () => {
    expect(StartupInput.parse({ ...valid, contact: "not-a-contact" }).success).toBe(false);
    expect(StartupLinks.contactHref("founders@medslot.example")).toBe("mailto:founders@medslot.example");
  });

  it("accepts open roles with an apply URL or founder email", () => {
    expect(
      StartupInput.parse({
        ...valid,
        hiring: true,
        openRoles: [{ title: "UI/UX Designer", applyUrlOrEmail: "founders@medslot.example" }],
      }).success,
    ).toBe(true);
    expect(
      StartupInput.parse({
        ...valid,
        hiring: true,
        openRoles: [{ title: "UI/UX Designer", applyUrlOrEmail: "not-a-link" }],
      }).success,
    ).toBe(false);
  });

  it("parses founders with a VGU batch", () => {
    const members = StartupMembers.parseFounders("Ishaan Jain (B.Tech CSE '26), Riya Sen (MBA '26)", {
      id: "u-riya",
      name: "Riya Sen",
    } as never);
    expect(members[0]?.batch).toBe("B.Tech CSE '26");
    expect(members[1]?.userId).toBe("u-riya");
  });

  it("builds a slug from the startup name", () => {
    expect(StartupLinks.slugify("KisanPulse")).toBe("kisanpulse");
    expect(StartupLinks.slugify("JaipurCraft AI")).toBe("jaipurcraft-ai");
  });
});

describe("startup approval rules", () => {
  it("maps review actions including request changes", () => {
    expect(StartupApproval.nextStatus("approve")).toBe("approved");
    expect(StartupApproval.nextStatus("reject")).toBe("rejected");
    expect(StartupApproval.nextStatus("request_changes")).toBe("changes_requested");
    expect(StartupApproval.nextStatus("feature")).toBeNull();
  });

  it("only lets admins review and feature startups", () => {
    expect(StartupApproval.canReview({ role: "admin" })).toBe(true);
    expect(StartupApproval.canReview({ role: "class_rep" })).toBe(false);
    expect(StartupApproval.canFeature({ role: "admin" })).toBe(true);
    expect(StartupApproval.canFeature({ role: "student" })).toBe(false);
  });

  it("keeps pending startups off the directory and gates guests", () => {
    const pending = { approval_status: "pending", deleted_at: null, hidden: false, submitter_id: "u-riya" };
    expect(StartupApproval.isPublic(pending)).toBe(false);
    expect(StartupApproval.canView(pending, null)).toBe(false);
    expect(StartupApproval.canView(pending, { id: "u-riya" } as never)).toBe(true);
    expect(StartupApproval.canView(pending, { id: "u-alok", role: "admin" } as never)).toBe(true);
    expect(StartupApproval.isPublic({ approval_status: "approved", deleted_at: null, hidden: false })).toBe(true);
  });

  it("lets a submitter edit only before approval", () => {
    expect(StartupApproval.canEdit({ submitter_id: "u-riya", approval_status: "pending" }, { id: "u-riya" } as never)).toBe(true);
    expect(StartupApproval.canEdit({ submitter_id: "u-riya", approval_status: "approved" }, { id: "u-riya" } as never)).toBe(false);
  });
});
