import { test, expect, type Page } from "@playwright/test";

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
  const boxes = page.locator(".otp-box:visible");
  await boxes.first().waitFor();
  for (let i = 0; i < 6; i += 1) await boxes.nth(i).fill("482917"[i]!);
  await page.locator("button:visible", { hasText: "Verify" }).click();
  await page.waitForURL(/\/(home|onboarding)/);
}

test("calendar renders without hydration errors", async ({ page }) => {
  await signIn(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto("/calendar");
  await expect(page.getByTestId("month-calendar")).toBeVisible();
  await page.waitForTimeout(800);
  expect(errors).toEqual([]);
});

test("snippets board fits a 390px viewport", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/snippets");
  await expect(page.getByRole("heading", { name: "Code Snippets" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("upload note form has no placeholder upload state", async ({ page }) => {
  await signIn(page);
  await page.goto("/notes/new");
  await expect(page.locator('input[name="title"]')).toHaveValue("");
  await expect(page.getByText("3.4 MB · 18 pages · Ready")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Preview" })).toHaveCount(0);
});

test("note detail reports are distinguishable and thread count agrees", async ({ page }) => {
  await signIn(page);
  await page.goto("/notes/note-dp-trees");
  await expect(page.getByRole("button", { name: "Report this upload" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Report the uploader" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Report", exact: true })).toHaveCount(0);
  await expect(page.getByText(/1 threads/)).toHaveCount(0);
});

test("startups submission form has a heading and clean logo label", async ({ page }) => {
  await signIn(page);
  await page.goto("/startups/new");
  await expect(page.getByRole("heading", { name: "Submit your startup", level: 1 })).toBeVisible();
  await expect(
    page.locator("label").filter({ hasText: "Startup logo" }).locator(".caption"),
  ).toHaveCSS("display", "block");
});

test("planner shows the calendar feed as a copyable control", async ({ page }) => {
  await signIn(page);
  await page.goto("/planner");
  await expect(page.getByTestId("planner-feed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy feed link" })).toBeVisible();
  await expect(page.getByText(/Subscribe:/)).toHaveCount(0);
});

test("settings switches toggle and save reports success", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings", { waitUntil: "networkidle" });
  const firstSwitch = page.getByTestId("settings-switch").first();
  await expect(firstSwitch).toBeVisible();
  const initial = await firstSwitch.getAttribute("aria-checked");
  await firstSwitch.click();
  await expect(firstSwitch).toHaveAttribute("aria-checked", initial === "true" ? "false" : "true");
  await firstSwitch.click();
  await expect(firstSwitch).toHaveAttribute("aria-checked", initial ?? "true");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
});

test("activity mark all as read clears the unread count", async ({ page }) => {
  await signIn(page);
  await page.goto("/activity");
  const button = page.getByTestId("mark-all-read");
  if (await button.isDisabled()) {
    await expect(page.getByText("0 unread")).toBeVisible();
    return;
  }
  await button.click();
  await expect(page.getByText("0 unread")).toBeVisible();
  await expect(button).toBeDisabled();
});

test("library renewal opens a date field for existing books", async ({ page }) => {
  await signIn(page);
  const title = `E2E book ${Date.now()}`;
  const created = await page.request.post("/api/library", {
    data: { title, dueAt: "2027-02-10T09:00:00+05:30", issuedAt: "" },
  });
  expect(created.ok()).toBe(true);
  await page.goto("/library");
  const card = page.locator("article", { hasText: title });
  await card.getByRole("button", { name: "Renewed" }).click();
  const input = page.getByLabel(`New due date for ${title}`);
  await expect(input).toHaveValue("2027-02-10");
  await input.fill("2027-02-20");
  await page.getByRole("button", { name: "Save new due date" }).click();
  await expect(input).toHaveCount(0);
});
