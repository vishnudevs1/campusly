import { test, expect, type Page } from "@playwright/test";

let ipSeq = 0;

test.beforeEach(async ({ page }, testInfo) => {
  ipSeq += 1;
  const octet = ((testInfo.workerIndex + 5) * 37 + ipSeq) % 240 + 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `192.0.2.${octet}` });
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

test("drop bot sorts a WhatsApp forms line into Forms with one confirm", async ({ page }) => {
  await signIn(page);
  const stamp = Date.now();
  const title = `Mess feedback form ${stamp}`;
  await page.goto("/drop");
  await expect(page.getByRole("heading", { name: /Drop anything/i })).toBeVisible();
  await page.getByTestId("drop-text").fill(`${title} — All Students must fill it\nhttps://forms.gle/e2e${stamp}`);
  await page.getByTestId("drop-read").click();

  await expect(page.getByTestId("drop-classifier-result")).toHaveText("Forms");
  await expect(page.getByTestId("drop-destination")).toHaveValue("forms");
  await expect(page.getByTestId("drop-field-url")).toHaveValue(`https://forms.gle/e2e${stamp}`);
  await expect(page.getByTestId("drop-field-mandatory")).toBeChecked();

  await page.getByTestId("drop-confirm").click();
  await expect(page.getByTestId("drop-result")).toContainText("Forms");
  await expect(page.getByTestId("drop-result")).toContainText("Take a look");

  await page.goto("/forms");
  await expect(page.getByTestId("form-card").filter({ hasText: title })).toBeVisible();
});

test("drop bot is honest about junk and lets you pick the section yourself", async ({ page }) => {
  await signIn(page);
  const stamp = Date.now();
  await page.goto("/drop");
  await page.getByTestId("drop-text").fill(`haha okay thanks ${stamp}`);
  await page.getByTestId("drop-read").click();

  await expect(page.getByTestId("drop-classifier-result")).toHaveText("Not sure yet");
  await expect(page.getByText(/Not sure where this one goes/i)).toBeVisible();
  await page.getByTestId("drop-destination").selectOption("notes");
  await page.getByTestId("drop-title").fill(`Random note ${stamp}`);
  await page.getByTestId("drop-field-body").fill(`A note I decided to keep ${stamp}`);
  await page.getByTestId("drop-confirm").click();
  await expect(page.getByTestId("drop-result")).toContainText("Notes");
});
