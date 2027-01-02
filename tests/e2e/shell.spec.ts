import { test, expect, type Page } from "@playwright/test";

let ipSeq = 0;

test.beforeEach(async ({ page }, testInfo) => {
  ipSeq += 1;
  const octet = ((testInfo.workerIndex * 60 + ipSeq) % 240) + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${octet}` });
});

async function signIn(page: Page, email = "vishnu.kumar@vgu.ac.in") {
  await page.goto("/sign-in");
  await page.locator(".si-field:visible input").fill(email);
  await page.locator("button.si-btn-primary:visible", { hasText: "Send 6-digit code" }).click();
  const boxes = page.locator(".otp-box:visible");
  await boxes.first().waitFor();
  for (let i = 0; i < 6; i += 1) await boxes.nth(i).fill("482917"[i]!);
  await page.locator("button:visible", { hasText: "Verify" }).click();
  await page.waitForURL(/\/(home|onboarding)/);
  if (page.url().includes("onboarding")) {
    await page.getByRole("button", { name: /Skip for now/i }).click();
    await page.waitForURL(/\/home/);
  }
}

test("desktop sidebar groups navigation and marks the active page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile");
  await signIn(page);
  const sidebar = page.locator(".sidebar");
  for (const group of ["Campus", "Plan", "Explore", "You"]) {
    await expect(sidebar.locator(".nav-label", { hasText: group })).toBeVisible();
  }
  const nav = sidebar.locator(".nav");
  await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Calendar", exact: true }).click();
  await page.waitForURL(/\/calendar/);
  await expect(nav.getByRole("link", { name: "Calendar", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Home", exact: true })).not.toHaveAttribute("aria-current", "page");
  // Every primary link stays reachable without scrolling the sidebar.
  const box = await sidebar.locator(".nav").boundingBox();
  const last = await sidebar.locator(".nav a").last().boundingBox();
  expect(box && last && last.y + last.height <= box.y + box.height + 1).toBeTruthy();
});

test("home fits the mobile viewport without horizontal overflow", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/home");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await expect(page.getByTestId("due-soon").getByRole("link").first()).toHaveAttribute("href", "/deadlines");
  const nav = page.locator(".bottom-nav");
  await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("button", { name: "Create" })).toHaveAttribute("aria-haspopup", "dialog");
});

test("mobile menu traps the page, closes on Escape and restores focus", async ({ page }) => {
  test.skip(test.info().project.name === "desktop");
  await signIn(page);
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.focus();
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Calendar" }).click();
  await page.waitForURL(/\/calendar/);
  await expect(page.getByRole("dialog", { name: "Navigation" })).toHaveCount(0);
});

test("create hub is an accessible dialog with the four create flows", async ({ page }) => {
  await signIn(page);
  const opener = page.locator("button.sidebar-create:visible, .bottom-nav button.plus:visible");
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "What are you sharing?" });
  await expect(dialog).toBeVisible();
  for (const name of ["Upload Note", "New Snippet", "Share News", "Create Event"]) {
    await expect(dialog.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await opener.click();
  await page.getByRole("dialog", { name: "What are you sharing?" }).getByRole("link", { name: /Upload Note/ }).click();
  await page.waitForURL(/\/notes\/new/);
});

test("skip link and visible keyboard focus", async ({ page }, testInfo) => {
  await signIn(page);
  await page.goto("/home");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await skip.focus();
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  const navLink = testInfo.project.name === "desktop"
    ? page.locator(".sidebar .nav").getByRole("link", { name: "Notes & PYQs", exact: true })
    : page.locator(".bottom-nav").getByRole("link", { name: "Notes" });
  await navLink.focus();
  await expect(navLink).toBeFocused();
  const outline = await navLink.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
});

test("home circles rail only links to circles the student can open", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile");
  const email = `e2e-shell-${Date.now()}@vgu.ac.in`;
  await signIn(page, "alok.kumar@vgu.ac.in");
  await page.request.post("/api/admin/pilot", {
    data: { action: "invite", email, reason: "e2e shell circles" },
  });
  await page.request.post("/api/auth", { data: { action: "logout" } });
  await signIn(page, email);
  await page.goto("/home");
  const links = page.locator(".rail-list-link");
  expect(await links.count()).toBeGreaterThan(0);
  const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute("href")!));
  for (const href of hrefs) {
    const res = await page.request.get(href);
    expect(res.status(), `${href} should open for a student who can see it`).toBe(200);
  }
});
