export const CIRCLE_THEMES = [
  "mono-classic",
  "neon-night",
  "chai-sunset",
  "mango",
  "retro-pixel",
  "pastel",
] as const;

export type CircleTheme = (typeof CIRCLE_THEMES)[number];

export function resolveTheme(input: {
  circleTheme?: string | null;
  conversationTheme?: string | null;
  appTheme?: string | null;
}): CircleTheme {
  for (const value of [input.circleTheme, input.conversationTheme, input.appTheme, "chai-sunset"]) {
    if (value && (CIRCLE_THEMES as readonly string[]).includes(value)) return value as CircleTheme;
  }
  return "chai-sunset";
}
