import { describe, expect, it } from "vitest";
import { facultyEmailDomains, isFacultyEmail } from "@/brand";
import { parseStudentEmail } from "@/lib/email-batch";
import { canRequestFaculty, isStudentRollEmail } from "@/lib/faculty";
import { canPostCampusForm, trustedFormBadge } from "@/lib/forms";
import { canPublishDirectly, noticeBadge } from "@/lib/notices";
import { grievanceOfficer, launchGrievanceReady } from "@/lib/grievance";

describe("student email parse", () => {
  it("reads a roll-pattern address as a student batch", () => {
    expect(parseStudentEmail("25tec2cs136@vgu.ac.in")).toEqual({
      year: 2025,
      branch: "CS",
      branchLabel: "CS",
      program: "tec",
      roll: "136",
    });
    expect(isStudentRollEmail("25tec2cs136@vgu.ac.in")).toBe(true);
    expect(canRequestFaculty("25tec2cs136@vgu.ac.in")).toBe(false);
  });

  it("does not treat a name local part as a student roll", () => {
    expect(parseStudentEmail("firstname.lastname@vgu.ac.in")).toBeNull();
    expect(canRequestFaculty("firstname.lastname@vgu.ac.in")).toBe(true);
  });
});

describe("faculty powers", () => {
  it("keeps FACULTY_EMAIL_DOMAINS empty by default", () => {
    expect(facultyEmailDomains()).toEqual([]);
    expect(isFacultyEmail("firstname.lastname@vgu.ac.in")).toBe(false);
  });

  it("gives pending faculty no badge powers", () => {
    const pending = { role: "student" };
    expect(canPostCampusForm(pending)).toBe(false);
    expect(canPublishDirectly(pending)).toBe(false);
    expect(noticeBadge("student", "student")).toBe("Student-submitted");
    expect(trustedFormBadge("https://forms.gle/abc", pending)).toBe(false);
  });

  it("lets approved faculty post official notices and trusted forms", () => {
    const faculty = { role: "faculty" };
    expect(canPostCampusForm(faculty)).toBe(true);
    expect(canPublishDirectly(faculty)).toBe(true);
    expect(noticeBadge("faculty", "faculty")).toBe("Official notice");
    expect(trustedFormBadge("https://forms.gle/abc", faculty)).toBe(true);
  });
});

describe("grievance officer config", () => {
  it("shows being appointed when env is blank", () => {
    const prevName = process.env.GRIEVANCE_OFFICER_NAME;
    const prevEmail = process.env.GRIEVANCE_OFFICER_EMAIL;
    delete process.env.GRIEVANCE_OFFICER_NAME;
    delete process.env.GRIEVANCE_OFFICER_EMAIL;
    expect(grievanceOfficer().label).toBe("Grievance officer: being appointed");
    process.env.GRIEVANCE_OFFICER_NAME = prevName;
    process.env.GRIEVANCE_OFFICER_EMAIL = prevEmail;
  });

  it("fails launch health only for production launch with blank officer", () => {
    const env = process.env as { NODE_ENV?: string; APP_STAGE?: string };
    const prevNode = env.NODE_ENV;
    const prevStage = env.APP_STAGE;
    const prevName = process.env.GRIEVANCE_OFFICER_NAME;
    const prevEmail = process.env.GRIEVANCE_OFFICER_EMAIL;
    env.NODE_ENV = "production";
    env.APP_STAGE = "pilot";
    delete process.env.GRIEVANCE_OFFICER_NAME;
    delete process.env.GRIEVANCE_OFFICER_EMAIL;
    expect(launchGrievanceReady()).toBe(true);
    env.APP_STAGE = "preview";
    expect(launchGrievanceReady()).toBe(true);
    env.APP_STAGE = "launch";
    expect(launchGrievanceReady()).toBe(false);
    process.env.GRIEVANCE_OFFICER_NAME = "Officer";
    process.env.GRIEVANCE_OFFICER_EMAIL = "officer@example.com";
    expect(launchGrievanceReady()).toBe(true);
    env.NODE_ENV = prevNode;
    env.APP_STAGE = prevStage;
    process.env.GRIEVANCE_OFFICER_NAME = prevName;
    process.env.GRIEVANCE_OFFICER_EMAIL = prevEmail;
  });
});
