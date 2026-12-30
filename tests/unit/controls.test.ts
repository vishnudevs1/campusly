import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const n = hex.replace("#", "");
  const r = Number.parseInt(n.slice(0, 2), 16);
  const g = Number.parseInt(n.slice(2, 4), 16);
  const b = Number.parseInt(n.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

describe("control colour", () => {
  it("posts the final design-system tokens and keeps earlier names as aliases", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const defaults = readFileSync("src/styles/control-tokens.css", "utf8");
    const controls = readFileSync("src/styles/controls.css", "utf8");
    const globals = readFileSync("src/app/globals.css", "utf8");
    for (const file of [tokens, defaults]) {
      expect(file).toContain("--control-on: #161514");
      expect(file).toContain("--control-on-knob: #FFFFFF");
      expect(file).toContain("--control-off: #E6E6E3");
      expect(file).toContain("--control-off-border: #555452");
      expect(file).toContain("--control-on: #E8E8E6");
      expect(file).toContain("--control-on-knob: #0E0E0D");
      expect(file).toContain("--control-off: #2A2A29");
      expect(file).toContain("--control-off-border: #A09F9D");
      expect(file).toContain("--control-on-fg: var(--control-on-knob)");
      expect(file).toContain("--control-track: var(--control-off)");
      expect(file).toContain('[data-mode="dark"]');
    }
    expect(globals.indexOf("control-tokens.css")).toBeLessThan(globals.indexOf("tokens.css"));
    expect(globals.indexOf("tokens.css")).toBeLessThan(globals.indexOf("controls.css"));
    expect(controls).toContain("background: var(--control-on)");
    expect(controls).toContain("var(--control-off-border)");
    expect(controls).toContain(".tabs .on");
    expect(controls).toContain(".btn-primary");
    expect(controls).toContain(".btn-send");
    expect(controls).toContain(".nr-fill");
    expect(controls).toContain('input[type="checkbox"]');
    expect(controls).toContain(".nav a.active");
    expect(controls).toContain(".reaction.on");
    expect(controls).not.toContain("var(--lilac)");
    expect(controls).not.toContain("var(--coral)");
    expect(controls).not.toContain("var(--lime)");
    expect(controls).not.toContain("var(--sky)");
  });

  it("keeps on and off control pairs at 3:1 contrast in light and dark", () => {
    expect(contrast("#161514", "#FFFFFF")).toBeGreaterThanOrEqual(3);
    expect(contrast("#555452", "#FFFFFF")).toBeGreaterThanOrEqual(3);
    expect(contrast("#555452", "#E6E6E3")).toBeGreaterThanOrEqual(3);
    expect(contrast("#E8E8E6", "#0E0E0D")).toBeGreaterThanOrEqual(3);
    expect(contrast("#A09F9D", "#0E0E0D")).toBeGreaterThanOrEqual(3);
    expect(contrast("#A09F9D", "#2A2A29")).toBeGreaterThanOrEqual(3);
  });
});
