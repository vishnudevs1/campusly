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
  const code = "482917";
  const boxes = page.locator(".otp-box:visible");
  await boxes.first().waitFor();
  for (let i = 0; i < 6; i += 1) {
    await boxes.nth(i).fill(code[i]!);
  }
  await page.locator("button:visible", { hasText: "Verify" }).click();
  await page.waitForURL(/\/(home|onboarding)/);
}

test("month calendar shows campus items and opens a day", async ({ page }) => {
  await signIn(page);
  await page.goto("/calendar?month=2027-01");
  await expect(page.getByTestId("month-calendar")).toBeVisible();
  await expect(page.getByTestId("calendar-month-title")).toHaveText("January 2027");
  await expect(page.getByTestId("calendar-grid")).toBeVisible();
  await page.getByTestId("cal-day-2027-01-12").click();
  const sheet = page.getByTestId("cal-day-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("10th Convocation")).toBeVisible();
  await sheet.getByRole("link", { name: /10th Convocation/ }).click();
  await page.waitForURL(/\/events\/evt-convocation/);
  await expect(page.getByRole("heading", { name: "10th Convocation" })).toBeVisible();
});

test("month calendar previous and today controls work", async ({ page }) => {
  await signIn(page);
  await page.goto("/calendar?month=2027-01");
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page.getByTestId("calendar-month-title")).toHaveText("December 2026");
  await page.getByTestId("calendar-today").click();
  await expect(page.getByTestId("month-calendar")).toBeVisible();
});

test("calendar lives in the sidebar on desktop and the overflow menu on mobile", async ({ page }, testInfo) => {
  await signIn(page);
  await page.goto("/home");
  await expect(page.locator(".bottom-nav").getByRole("link", { name: "Calendar" })).toHaveCount(0);
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator(".mobile-drawer").getByRole("link", { name: "Calendar" }).click();
  } else {
    await page.locator(".sidebar").getByRole("link", { name: "Calendar" }).click();
  }
  await expect(page.getByTestId("month-calendar")).toBeVisible();
});
