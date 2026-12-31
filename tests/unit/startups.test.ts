import { describe, expect, it } from "vitest";
import {
  StartupApproval,
  StartupInput,
  StartupLinks,
} from "@/lib/startups";

const valid = {
  name: "CampusKart",
  oneLiner: "Hostel deliveries from campus stores.",
  description: "Snacks and printouts to the hostel gate.",
  stage: "MVP",
  category: "Consumer",
  website: "https://campuskart.example",
  instagram: "",
  linkedin: "",
  x: "",
  github: "",
  hiring: false,
  careersUrl: "",
  contact: "hello@campuskart.example",
  founders: [{ name: "Riya Sharma", email: "riya.sharma@vgu.ac.in" }],
  openRoles: [],
};

describe("startup validation", () => {
  it("accepts a complete student submission", () => {
    const parsed = StartupInput.parse(valid);
    expect(parsed.success).toBe(true);
  });

  it("rejects a short name or one-liner", () => {
    expect(StartupInput.parse({ ...valid, name: "A" }).success).toBe(false);
    expect(StartupInput.parse({ ...valid, oneLiner: "Short" }).success).toBe(false);
  });

  it("rejects unknown stages and categories", () => {
    expect(StartupInput.parse({ ...valid, stage: "Unicorn" }).success).toBe(false);
    expect(StartupInput.parse({ ...valid, category: "Crypto" }).success).toBe(false);
  });

  it("requires a contact email or http(s) link", () => {
    expect(StartupInput.parse({ ...valid, contact: "not-a-contact" }).success).toBe(false);
    expect(StartupInput.parse({ ...valid, contact: "https://campuskart.example/hello" }).success).toBe(true);
    expect(StartupLinks.contactHref("hello@campuskart.example")).toBe("mailto:hello@campuskart.example");
  });

  it("requires a careers URL when hiring and hides it otherwise", () => {
    expect(StartupInput.parse({ ...valid, hiring: true, careersUrl: "" }).success).toBe(false);
    expect(StartupInput.parse({ ...valid, hiring: true, careersUrl: "https://campuskart.example/careers" }).success).toBe(true);
    expect(StartupLinks.hiringHref({ hiring: false, careers_url: "https://campuskart.example/careers" })).toBeNull();
    expect(StartupLinks.hiringHref({ hiring: true, careers_url: "https://campuskart.example/careers" })).toBe(
      "https://campuskart.example/careers",
    );
  });

  it("accepts optional open roles with titles and links", () => {
    expect(
      StartupInput.parse({
        ...valid,
        hiring: true,
        careersUrl: "https://campuskart.example/careers",
        openRoles: [{ title: "Campus rider", link: "https://campuskart.example/careers/rider" }],
      }).success,
    ).toBe(true);
    expect(
      StartupInput.parse({
        ...valid,
        hiring: true,
        careersUrl: "https://campuskart.example/careers",
        openRoles: [{ title: "Campus rider", link: "not-a-link" }],
      }).success,
    ).toBe(false);
  });
});

describe("startup approval rules", () => {
  it("lets a moderator approve or reject and maps the next status", () => {
    expect(StartupApproval.nextStatus("approve")).toBe("approved");
    expect(StartupApproval.nextStatus("reject")).toBe("rejected");
    expect(StartupApproval.nextStatus("feature")).toBeNull();
  });

  it("only lets admins set the featured slot", () => {
    expect(StartupApproval.canFeature({ role: "admin" })).toBe(true);
    expect(StartupApproval.canFeature({ role: "class_rep" })).toBe(false);
    expect(StartupApproval.canFeature({ role: "student" })).toBe(false);
    expect(StartupApproval.canFeature(null)).toBe(false);
  });

  it("keeps pending startups off the public directory", () => {
    const pending = { approval_status: "pending", deleted_at: null, hidden: false, submitter_id: "u-riya" };
    expect(StartupApproval.isPublic(pending)).toBe(false);
    expect(StartupApproval.canView(pending, null, false)).toBe(false);
    expect(StartupApproval.canView(pending, { id: "u-riya" } as never, false)).toBe(true);
    expect(StartupApproval.canView(pending, { id: "u-alok" } as never, true)).toBe(true);
    expect(
      StartupApproval.isPublic({ approval_status: "approved", deleted_at: null, hidden: false }),
    ).toBe(true);
  });
});
