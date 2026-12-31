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
  const bubble = page.getByTestId("chat-message").filter({ hasText: stamp }).first();
  await expect(bubble).toBeVisible();
  await expect(bubble.getByTestId("message-receipt")).toBeVisible();
  await expect(bubble.getByTestId("message-receipt")).not.toHaveAttribute("aria-label", "In flight");

  await expect(async () => {
    await bubble.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const startX = rect.left + 24;
      const startY = rect.top + 16;
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: startX, clientY: startY, pointerId: 1 }));
      el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: startX + 80, clientY: startY, pointerId: 1 }));
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: startX + 120, clientY: startY, pointerId: 1 }));
    });
    await expect(page.getByTestId("reply-quote")).toBeVisible();
  }).toPass();
  await page.getByPlaceholder(/Message lounge/i).fill(`reply ${stamp}`);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText(`reply ${stamp}`).first()).toBeVisible();

  await expect(async () => {
    await bubble.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          clientX: rect.left + 24,
          clientY: rect.top + 16,
          pointerId: 2,
        }),
      );
    });
    await page.waitForTimeout(550);
    await bubble.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          clientX: rect.left + 24,
          clientY: rect.top + 16,
          pointerId: 2,
        }),
      );
    });
    await expect(page.getByTestId("message-menu")).toBeVisible();
  }).toPass();
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Report" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  const other = page.getByTestId("chat-message").filter({ hasText: "Builders night" }).first();
  await expect(other).toBeVisible();
  await other.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: rect.left + 24,
        clientY: rect.top + 16,
        pointerId: 3,
      }),
    );
  });
  await page.waitForTimeout(550);
  await other.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        clientX: rect.left + 24,
        clientY: rect.top + 16,
        pointerId: 3,
      }),
    );
  });
  await expect(page.getByTestId("message-menu")).toBeVisible();
  await expect(page.getByRole("button", { name: "Block" })).toBeVisible();
});
