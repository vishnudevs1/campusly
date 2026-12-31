/** Working title and brand knobs. Change the name here only. */
export const APP_NAME = "Campusly";

export const APP_HEADLINE = "Your batch, all in one place.";

export const APP_TAGLINE = APP_HEADLINE;

/** Secondary social line for Open Graph and share cards. */
export const APP_SOCIAL_LINE = "Your batch group, minus the chaos.";

export const APP_SUBLINE =
  "Notes, PYQs, code, events and memes from VGU friends. Opens in a second, no app install.";

export const APP_DESCRIPTION = APP_SUBLINE;

export const APP_BADGE_PRIMARY = "Made at VGU";
export const APP_INDEPENDENCE = "Independent student-built app, not affiliated with VGU administration";
export const APP_BADGE_SECONDARY = "No more lost PDFs";
export const APP_SIGNIN_HINT = "Sign in with your @vgu.ac.in email";
export const APP_EVENTS_CARD = "Every fest, club and hackathon at VGU.";
export const APP_SAMPLE_LABEL = "B.Tech CSE · Sem 5 · Sec A";

/** Launch sign-up domains. Add another VGU domain here if students use one. */
export const ALLOWED_EMAIL_DOMAINS = ["vgu.ac.in"] as const;

export const ALLOWED_EMAIL_ERROR =
  "Campusly is open to VGU students for this launch. Sign in with your @vgu.ac.in email.";

function splitDomains(raw: string | undefined, fallback: readonly string[]) {
  const values = (raw ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return values.length > 0 ? values : [...fallback];
}

export function allowedEmailDomains() {
  return splitDomains(process.env.ALLOWED_EMAIL_DOMAINS, ALLOWED_EMAIL_DOMAINS);
}

export function facultyEmailDomains() {
  return splitDomains(process.env.FACULTY_EMAIL_DOMAINS, []);
}

export function emailDomain(email: string) {
  return email.trim().toLowerCase().split("@")[1] ?? "";
}

export function isFacultyEmail(email: string) {
  return facultyEmailDomains().includes(emailDomain(email));
}

export function adminEmailAddresses() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEmail(email: string, domains: readonly string[] = allowedEmailDomains()): boolean {
  const value = email.trim().toLowerCase();
  if (adminEmailAddresses().includes(value)) return true;
  const domain = emailDomain(value);
  return domains.some((allowed) => domain === allowed.toLowerCase()) || facultyEmailDomains().includes(domain);
}

export const DISPLAY_FONT_FAMILY = "var(--font-bricolage), var(--font-display), var(--font-sans)";

export const THEME_PRESETS = [
  { id: "mono-classic", label: "Mono Classic", hint: "Clean monochrome focus" },
  { id: "neon-night", label: "Neon Night", hint: "Deep dark + lilac highlight" },
  { id: "chai-sunset", label: "Chai Sunset", hint: "Warm coral, sun and cream" },
  { id: "mango", label: "Mango", hint: "Sunlit campus yellow" },
  { id: "retro-pixel", label: "Retro Pixel", hint: "Crisp grid and arcade blue" },
  { id: "pastel", label: "Pastel", hint: "Soft pink and mint" },
] as const;

export type ThemePresetId = (typeof THEME_PRESETS)[number]["id"];

export const DEMO_OTP = "482917";

export const GIF_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const NOTE_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
export const MEME_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
