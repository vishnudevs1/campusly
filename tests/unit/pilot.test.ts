import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appStage, envPilotEmails, pilotGateEnabled } from "@/lib/stage";
import { PILOT_BETA_MESSAGE } from "@/lib/pilot";
import { plannerTone } from "@/lib/planner-tone";
import { launchGrievanceReady } from "@/lib/grievance";

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const n = hex.replace("#", "");
  return (
    0.2126 * channel(Number.parseInt(n.slice(0, 2), 16)) +
    0.7152 * channel(Number.parseInt(n.slice(2, 4), 16)) +
    0.0722 * channel(Number.parseInt(n.slice(4, 6), 16))
  );
}

function contrast(a: string, b: string) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

describe("pilot stage", () => {
  it("defaults to pilot and keeps the launch grievance check off until launch", () => {
    const env = process.env as { APP_STAGE?: string; NODE_ENV?: string };
    const prevStage = env.APP_STAGE;
    const prevNode = env.NODE_ENV;
    delete env.APP_STAGE;
    expect(appStage()).toBe("pilot");
    expect(pilotGateEnabled()).toBe(true);
    env.APP_STAGE = "launch";
    expect(pilotGateEnabled()).toBe(false);
    env.NODE_ENV = "production";
    env.APP_STAGE = "pilot";
    delete process.env.GRIEVANCE_OFFICER_NAME;
    delete process.env.GRIEVANCE_OFFICER_EMAIL;
    expect(launchGrievanceReady()).toBe(true);
    env.APP_STAGE = prevStage;
    env.NODE_ENV = prevNode;
  });

  it("reads PILOT_INVITE_EMAILS and uses the private beta copy", () => {
    const prev = process.env.PILOT_INVITE_EMAILS;
    process.env.PILOT_INVITE_EMAILS = " Friend@vgu.ac.in, other@vgu.ac.in ";
    expect(envPilotEmails()).toEqual(["friend@vgu.ac.in", "other@vgu.ac.in"]);
    expect(PILOT_BETA_MESSAGE).toBe("Campusly is in private beta");
    process.env.PILOT_INVITE_EMAILS = prev;
  });
});

describe("design system v6 tokens", () => {
  it("appends lost-found and planner tokens and maps planner kinds", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    expect(tokens).toContain("--color-identity-lost-found: #0FA98B");
    expect(tokens).toContain("--color-planner-study: #6843D6");
    expect(tokens).toContain("--color-planner-form-soft: #E9ECFA");
    expect(tokens).toContain('[data-theme="dark"], [data-mode="dark"], .dark');
    expect(tokens).toContain(':root:not([data-theme="light"]):not([data-mode="light"])');
    expect(tokens).toContain("--color-planner-study-soft: #EFE9FF");
    expect(tokens).toContain("--color-planner-study-soft: #332D42");
    expect(tokens).toContain("--control-on: #161514");
    expect(plannerTone("Study")).toBe("study");
    expect(plannerTone("Assignment/Deadline")).toBe("assignment");
    expect(plannerTone("Library book")).toBe("library");
    expect(plannerTone("Form")).toBe("form");
    expect(plannerTone("Other")).toBe("personal");
  });

  it("keeps lost-found ink on soft and planner accents on soft at readable contrast", () => {
    expect(contrast("#096251", "#DDF3EF")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#86EFDF", "#1E3A35")).toBeGreaterThanOrEqual(4.5);
    const pairs = [
      ["#6843D6", "#EFE9FF"],
      ["#1B63C6", "#E2EDFC"],
      ["#C9432D", "#FFDEDA"],
      ["#856000", "#FFF3D4"],
      ["#BE236B", "#F9E1EC"],
      ["#39751A", "#EAF6DF"],
      ["#087F78", "#DDF3EF"],
      ["#374FA0", "#E9ECFA"],
      ["#B69CFF", "#332D42"],
      ["#7CB8FF", "#24303D"],
      ["#FF8A70", "#43221D"],
      ["#FCD34D", "#433718"],
      ["#F472B6", "#3C222F"],
      ["#A3E635", "#2C3915"],
      ["#5EEAD4", "#1E3A35"],
      ["#A5B4FC", "#292D48"],
    ] as const;
    for (const [fg, bg] of pairs) {
      expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
});
