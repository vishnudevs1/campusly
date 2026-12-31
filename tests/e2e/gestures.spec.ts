import { expect, test, type Page } from "@playwright/test";

let ipSeq = 160;

test.beforeEach(async ({ page }) => {
  ipSeq += 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `192.0.2.${(ipSeq % 200) + 1}` });
});

async function signIn(page: Page, email = "vishnu.kumar@vgu.ac.in") {
  const res = await page.request.post("/api/auth", {
    headers: { "x-forwarded-for": `192.0.2.${Math.floor(Math.random() * 200) + 1}` },
    data: { action: "verify", email, code: "482917" },
  });
  expect(res.ok()).toBeTruthy();
}

test("drafts, receipts, swipe reply, and long-press menu", async ({ page }) => {
  await signIn(page);
  await page.goto("/chat/lounge-build");
  await expect(page.getByTestId("chat-skeleton")).toHaveCount(0);
  const stamp = `gesture ${test.info().project.name} ${Date.now()}`;
  await page.getByPlaceholder(/Message lounge/i).fill(stamp);
  await page.reload();
  await expect(page.getByPlaceholder(/Message lounge/i)).toHaveValue(stamp);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(stamp).first()).toBeVisible();
  await expect(page.getByTestId("message-receipt").last()).toBeVisible();

  const bubble = page.getByTestId("chat-message").filter({ hasText: stamp }).first();
  const box = await bubble.boundingBox();
  expect(box).toBeTruthy();
  if (box) {
    await page.mouse.move(box.x + 24, box.y + 16);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 18, { steps: 8 });
    await page.mouse.up();
  }
  await expect(page.getByTestId("reply-quote")).toBeVisible();
  await page.getByPlaceholder(/Message lounge/i).fill(`reply ${stamp}`);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(`reply ${stamp}`).first()).toBeVisible();

  await bubble.dispatchEvent("pointerdown");
  await page.waitForTimeout(550);
  await bubble.dispatchEvent("pointerup");
  await expect(page.getByTestId("message-menu")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Report" })).toBeVisible();
});
