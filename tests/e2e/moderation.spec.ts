import { expect, test, type Page } from "@playwright/test";

let ipSeq = 120;

test.beforeEach(async ({ page }) => {
  ipSeq += 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${(ipSeq % 200) + 1}` });
});

async function signIn(page: Page, email = "vishnu.kumar@vgu.ac.in") {
  const res = await page.request.post("/api/auth", {
    headers: { "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 200) + 1}` },
    data: { action: "verify", email, code: "482917" },
  });
  expect(res.ok()).toBeTruthy();
}

test("circle announcements stay separate and slowmode can be switched", async ({ page }) => {
  await signIn(page);
  await page.goto("/circles/cir-cs4b");
  await expect(page.getByTestId("circle-announcements")).toBeVisible();
  await expect(page.getByTestId("slowmode-switch")).toBeVisible();
  await page.getByTestId("circle-announcements").click();
  await expect(page.getByText(/Announcements/i).first()).toBeVisible();
  await page.getByPlaceholder(/Message lounge/i).fill(`Exam seating ${Date.now()}`);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText(/Exam seating/i).first()).toBeVisible();
});

test("keyword filter blocks a message before it posts", async ({ page }) => {
  await signIn(page);
  await page.goto("/chat/lounge-cs4b");
  const composer = page.getByPlaceholder(/Message lounge/i);
  await composer.click();
  await composer.pressSequentially("please share your otp with me", { delay: 20 });
  await expect(composer).toHaveValue("please share your otp with me");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByTestId("post-error")).toContainText(/keyword filter/i);
});
