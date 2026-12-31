import { expect, test, type Page } from "@playwright/test";

let ipSeq = 80;

test.beforeEach(async ({ page }) => {
  ipSeq += 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${(ipSeq % 200) + 1}` });
});

async function signIn(page: Page, email = "vishnu.kumar@vgu.ac.in") {
  const res = await page.request.post("/api/auth", {
    headers: { "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 200) + 1}` },
    data: { action: "verify", email, code: "482917" },
  });
  expect(res.ok()).toBeTruthy();
}

test("note Q&A threads, duplicate hint, and verified tick", async ({ page }) => {
  await signIn(page);
  await page.goto("/notes/note-dp-trees");
  await expect(page.getByTestId("qa-board")).toBeVisible();
  await expect(page.getByTestId("qa-skeleton")).toHaveCount(0);
  const stamp = `unique doubt ${test.info().project.name} ${Date.now()} xyzzy`;
  await page.getByLabel("Ask a question about this note").fill(stamp);
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("qa-notify")).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await page.locator("button.qa-thread", { hasText: stamp }).click();
  await page.getByPlaceholder("Write an answer").fill("Iterate capacity backwards in the 1D table.");
  await page.getByRole("button", { name: "Answer" }).click();
  await expect(page.getByText("Iterate capacity backwards in the 1D table.")).toBeVisible();
  await page.getByRole("button", { name: "Mark verified" }).click();
  await expect(page.getByTestId("qa-verified").first()).toBeVisible();
  await page.getByRole("button", { name: "All questions" }).click();
  await page.getByLabel("Ask a question about this note").fill(stamp);
  await expect(page.getByTestId("qa-duplicate")).toBeVisible();
  await expect(page.getByTestId("qa-duplicate")).toContainText(stamp);
});

test("PYQ page opens its own Q&A board", async ({ page }) => {
  await signIn(page);
  await page.goto("/notes/note-pyq-dsa");
  await expect(page.getByRole("heading", { name: /DSA End-Sem/ })).toBeVisible();
  await expect(page.getByTestId("qa-board")).toBeVisible();
});
