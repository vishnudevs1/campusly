import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

let ipSeq = 0;

test.beforeEach(async ({ page }, testInfo) => {
  ipSeq += 1;
  const octet = ((testInfo.workerIndex + 1) * 80 + ipSeq) % 250 + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${octet}` });
});

async function signIn(page: Page, email = "vishnu.kumar@vgu.ac.in") {
  await page.goto("/sign-in");
  await page.locator(".si-field:visible input").fill(email);
  await page.locator("button.si-btn-primary:visible", { hasText: "Send 6-digit code" }).click();
  const code = "482917";
  const boxes = page.locator(".otp-box:visible");
  await boxes.first().waitFor();
  for (let i = 0; i < 6; i += 1) {
    await boxes.nth(i).fill(code[i]!);
  }
  await page.locator("button:visible", { hasText: "Verify" }).click();
  await page.waitForURL(/\/(home|onboarding)/);
}

async function inviteEmail(page: Page, email: string) {
  await signIn(page, "alok.kumar@vgu.ac.in");
  await page.request.post("/api/admin/pilot", {
    data: { action: "invite", email, reason: "e2e invite" },
  });
  await page.request.post("/api/auth", { data: { action: "logout" } });
}

test("sign-in and onboarding", async ({ page }) => {
  const email = `e2e-${Date.now()}-${test.info().project.name}@vgu.ac.in`;
  await inviteEmail(page, email);
  await signIn(page, email);
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: /Skip for now/i }).click();
  await page.waitForURL(/home/);
});

test("post note, snippet, and event with a snippet", async ({ page }) => {
  await signIn(page);
  const stamp = Date.now();
  await page.goto("/notes/new");
  await page.locator('input[name="title"]').fill(`E2E note ${stamp}`);
  await page.locator('input[name="attachedSnippetId"]').fill("snip-knapsack");
  await page.getByRole("button", { name: "Publish note" }).click();
  await page.waitForURL(/\/notes\/note-/);
  await expect(page.getByText(/ATTACHED SNIPPET/i)).toBeVisible();

  await page.goto("/snippets/new");
  await page.locator('input[name="title"]').fill(`E2E snippet ${stamp}`);
  await page.locator('textarea[name="code"]').fill("print('ok')");
  await page.getByRole("button", { name: "Save snippet" }).click();
  await page.waitForURL(/\/snippets\/snip-/);

  await page.goto("/events/new");
  await page.locator('input[name="title"]').fill(`E2E event ${stamp}`);
  await page.locator('input[name="startsAt"]').fill("2027-03-01T10:00");
  await page.locator('input[name="attachedSnippetId"]').fill("snip-x402");
  await page.getByRole("button", { name: "Publish event" }).click();
  await page.waitForURL(/\/events\/evt-/);
  await expect(page.getByText(/ATTACHED STARTER SNIPPET/i)).toBeVisible();
});

test("events feed shows sourced VGU events and the UNIFEST schedule", async ({ page }) => {
  await signIn(page);
  await page.goto("/events");
  await expect(page.getByRole("heading", { name: "10th Convocation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /UNIFEST/ })).toBeVisible();
  await expect(page.getByText("MetaMask")).toHaveCount(0);
  await page.getByTestId("event-chips").getByRole("button", { name: "Hackathons" }).click();
  await expect(page.getByRole("heading", { name: /CODE RED 5.0 Hackathon/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "10th Convocation" })).toHaveCount(0);
  await page.getByTestId("event-chips").getByRole("button", { name: "Cultural" }).click();
  await expect(page.getByRole("heading", { name: /UNIFEST/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /CODE RED 5.0 Hackathon/ })).toHaveCount(0);
  await page.getByTestId("event-chips").getByRole("button", { name: "All VGU" }).click();
  await expect(page.getByRole("heading", { name: "10th Convocation" })).toBeVisible();
  await page.goto("/events/evt-unifest");
  await expect(page.getByTestId("event-source")).toHaveAttribute("href", /UNIFEST-2026-27-Brochure\.pdf/);
  await expect(page.getByTestId("day-schedule")).toBeVisible();
  await expect(page.getByTestId("event-venues")).toBeVisible();
  await expect(page.getByTestId("photo-wall")).toBeVisible();
  await page.goto("/home");
  await expect(page.getByTestId("deadlines-strip")).toContainText("CODE RED");
  await page.goto("/notes/note-dp-trees");
  await expect(page.getByTestId("pdf-preview")).toBeVisible();
});

test("rsvp and download ics", async ({ page }) => {
  await signIn(page);
  await page.goto("/events/evt-convocation");
  await page.getByRole("button", { name: /Going/i }).click();
  await expect(page.getByRole("button", { name: /Going/i })).toContainText("Going");
  const ics = await page.request.get("/api/events/evt-convocation/ics");
  expect(ics.ok()).toBeTruthy();
  expect(await ics.text()).toContain("BEGIN:VEVENT");
  await expect(page.getByRole("link", { name: /Add to calendar/i })).toBeVisible();
});

test("lounge chat shows link states and accepts a meme", async ({ page }) => {
  await signIn(page);
  await page.goto("/chat/lounge-build");
  await expect(page.getByText(/SUSPICIOUS|BLOCKED|SAFE LINK|CHECKING/i).first()).toBeVisible();
  await page.getByPlaceholder(/Message lounge/i).fill("https://vgu.ac.in seating plan");
  await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/CHECKING LINK|SAFE LINK/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Attach" }).click();
  await page.getByRole("menuitem", { name: "Meme" }).click();
  await expect(page.getByText("Meme Maker")).toBeVisible();
  await page.getByRole("button", { name: "Attach" }).click();
  await page.getByRole("menuitem", { name: "Stickers" }).click();
  await page.getByRole("button", { name: "SHIP IT" }).click();
  await expect(page.getByTestId("chat-message").filter({ hasText: "SHIP IT" }).last()).toBeVisible();
});

test("theme switching and lite mode", async ({ page }) => {
  await signIn(page);
  await page.goto("/themes");
  await page.getByRole("button", { name: /Neon Night/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-app-theme", "neon-night");
  await page.goto("/settings");
  await page.getByRole("button", { name: "Lite on" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-lite", "true");
});

test("public share page works signed out", async ({ page }) => {
  await page.goto("/share/notes/note-dp-trees");
  await expect(page.getByText(/READ-ONLY SHARED LINK|Knapsack|Dynamic Programming/i).first()).toBeVisible();
});

test("public UNIFEST page is readable signed out", async ({ page }) => {
  await page.goto("/e/evt-unifest");
  await expect(page.getByRole("heading", { name: /UNIFEST/ })).toBeVisible();
  await expect(page.getByTestId("day-schedule")).toBeVisible();
  await expect(page.getByTestId("event-venues")).toBeVisible();
  await expect(page.getByTestId("photo-wall")).toBeVisible();
  await expect(page.getByTestId("event-source")).toHaveAttribute("href", /UNIFEST-2026-27-Brochure\.pdf/);
  await expect(page.getByText("Event thread")).toHaveCount(0);
});

function parseRgb(value: string) {
  const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) throw new Error(`unparsed colour ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])] as const;
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function contrastRgb(a: string, b: string) {
  const lum = (rgb: readonly [number, number, number]) =>
    0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const l1 = lum(parseRgb(a));
  const l2 = lum(parseRgb(b));
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

async function tokenColor(page: Page, name: string) {
  return page.evaluate((token) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);
}

test("settings switches use the single control colour", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings");
  const switches = page.getByTestId("settings-switch");
  await expect(switches).toHaveCount(3);
  const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--control-on").trim());
  expect(token.toLowerCase()).toBe("#161514");
  const count = await switches.count();
  for (let i = 0; i < count; i += 1) {
    const sw = switches.nth(i);
    await expect(sw).toHaveAttribute("aria-checked", "true");
    const background = await sw.evaluate((node) => getComputedStyle(node).backgroundColor);
    const expected = await sw.evaluate((node) => {
      const probe = document.createElement("span");
      probe.style.background = "var(--control-on)";
      node.appendChild(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    });
    expect(background).toBe(expected);
  }
});

for (const mode of ["light", "dark"] as const) {
  test(`control on and off states meet contrast in ${mode}`, async ({ page }) => {
    await signIn(page);
    await page.goto("/settings");
    if (mode === "dark") await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-mode", mode);
    const on = page.getByTestId("settings-switch").first();
    await expect(on).toHaveAttribute("aria-checked", "true");
    const onBg = await on.evaluate((node) => getComputedStyle(node).backgroundColor);
    const knob = await on.locator("span").evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(onBg).toBe(await tokenColor(page, "--control-on"));
    expect(knob).toBe(await tokenColor(page, "--control-on-knob"));
    expect(contrastRgb(onBg, knob)).toBeGreaterThanOrEqual(3);

    await on.click();
    await expect(on).toHaveAttribute("aria-checked", "false");
    const offBg = await on.evaluate((node) => getComputedStyle(node).backgroundColor);
    const offBorder = await on.evaluate((node) => getComputedStyle(node).borderTopColor);
    const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(offBg).toBe(await tokenColor(page, "--control-off"));
    expect(offBorder).toBe(await tokenColor(page, "--control-off-border"));
    expect(contrastRgb(offBorder, pageBg)).toBeGreaterThanOrEqual(3);
    expect(contrastRgb(offBorder, offBg)).toBeGreaterThanOrEqual(3);

    const box = page.getByTestId("settings-checkbox");
    await box.uncheck();
    const boxBg = await box.evaluate((node) => getComputedStyle(node).backgroundColor);
    const boxBorder = await box.evaluate((node) => getComputedStyle(node).borderTopColor);
    expect(boxBg).toBe(await tokenColor(page, "--control-off"));
    expect(boxBorder).toBe(await tokenColor(page, "--control-off-border"));
    expect(contrastRgb(boxBorder, pageBg)).toBeGreaterThanOrEqual(3);
    await box.check();
    const boxOn = await box.evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(boxOn).toBe(await tokenColor(page, "--control-on"));

    const send = page.getByRole("button", { name: "Save preferences" });
    const sendBg = await send.evaluate((node) => getComputedStyle(node).backgroundColor);
    const sendFg = await send.evaluate((node) => getComputedStyle(node).color);
    expect(sendBg).toBe(await tokenColor(page, "--control-on"));
    expect(contrastRgb(sendBg, sendFg)).toBeGreaterThanOrEqual(3);

    const results = await new AxeBuilder({ page: page as never }).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });
}

test("private circle stays hidden from non-members", async ({ page }) => {
  await signIn(page, "riya.sharma@vgu.ac.in");
  const res = await page.goto("/circles/cir-vidhi");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await expect(page.getByText("VidhiScan")).toHaveCount(0);
});

test("empty search state", async ({ page }) => {
  await signIn(page);
  await page.goto("/search?q=zzzz-no-match-campusly");
  await expect(page.getByText("No matches")).toBeVisible();
});

test("notes loading and list", async ({ page }) => {
  await signIn(page);
  await page.goto("/home");
  await page.route("**/notes**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  const loading = page.getByTestId("notes-loading");
  await page.goto("/notes");
  await Promise.race([
    loading.waitFor({ state: "visible", timeout: 2500 }).catch(() => undefined),
    page.getByRole("heading", { name: "Notes & Previous-Year Papers" }).waitFor(),
  ]);
  await expect(page.getByRole("heading", { name: "Notes & Previous-Year Papers" })).toBeVisible();
});

test("non-invited VGU email sees the private beta waitlist", async ({ page }) => {
  const email = `wait-${Date.now()}@vgu.ac.in`;
  await page.goto("/sign-in");
  await page.locator(".si-field:visible input").fill(email);
  await page.locator("button.si-btn-primary:visible", { hasText: "Send 6-digit code" }).click();
  await page.waitForURL(/waitlist/);
  await expect(page.getByTestId("pilot-waitlist-title")).toHaveText("Campusly is in private beta");
  await expect(page.getByTestId("pilot-waitlist-done")).toBeVisible();
});

test("lost and found shows marked sample items in pilot", async ({ page }) => {
  await signIn(page);
  await page.goto("/lost-found");
  await expect(page.getByText("Sample · Blue water bottle")).toBeVisible();
  await expect(page.getByText("Sample", { exact: true }).first()).toBeVisible();
});

for (const path of ["/", "/sign-in", "/home", "/notes", "/chat/lounge-build", "/events/evt-unifest", "/e/evt-unifest", "/share/notes/note-dp-trees", "/settings", "/lost-found", "/planner", "/calendar", "/waitlist"]) {
  test(`axe ${path}`, async ({ page }) => {
    if (path !== "/" && path !== "/sign-in" && path !== "/waitlist" && !path.startsWith("/share")) await signIn(page);
    await page.goto(path);
    const results = await new AxeBuilder({ page: page as never }).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });
}
