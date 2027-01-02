import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.241" });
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

test("planner date picker offers quick picks and a calendar", async ({ page }) => {
  await signIn(page);
  const title = `Picker reminder ${Date.now()}`;
  await page.goto("/planner");
  await page.getByTestId("dtp-startsAt").click();
  await expect(page.getByRole("dialog", { name: /pick reminder time/i })).toBeVisible();
  await page.getByRole("button", { name: "Tomorrow 9 AM" }).click();
  await expect(page.locator('input[name="startsAt"]')).toHaveValue(/^\d{4}-\d{2}-\d{2}T09:00:00\+05:30$/);
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: /^12 / }).click();
  await page.getByRole("button", { name: "Tomorrow 9 AM" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("dialog", { name: /pick reminder time/i })).toHaveCount(0);

  await page.locator('input[name="title"]').fill(title);
  await page.getByRole("button", { name: "Save reminder" }).click();
  await expect(page.getByText(title)).toBeVisible();
});
