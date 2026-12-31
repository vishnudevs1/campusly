import { test, expect, type Page } from "@playwright/test";

let ipSeq = 80;

test.beforeEach(async ({ page }) => {
  ipSeq += 1;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${(ipSeq % 200) + 1}` });
});

async function signIn(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.locator(".si-field input:visible").first().fill(email);
  await page.locator("button:visible", { hasText: "Send 6-digit code" }).click();
  const code = "482917";
  for (let i = 0; i < 6; i += 1) {
    await page.locator(".otp-box:visible").nth(i).fill(code[i]!);
  }
  await page.locator("button:visible", { hasText: "Verify" }).click();
  await page.waitForURL(/\/(home|onboarding)/);
}

async function signOut(page: Page) {
  await page.request.post("/api/auth", { data: { action: "logout" } });
}

test("public startups directory can be browsed, searched, and filtered", async ({ page }) => {
  await page.goto("/startups");
  await expect(page.getByRole("heading", { name: "Startups" })).toBeVisible();
  await expect(page.getByTestId("startup-featured")).toContainText("CampusKart");
  await expect(page.getByRole("heading", { name: "AgroSense" })).toBeVisible();
  await page.getByTestId("startup-search").getByPlaceholder("Search startups").fill("soil");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("heading", { name: "AgroSense" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "CampusKart" })).toHaveCount(0);
  await page.goto("/startups?category=EdTech");
  await expect(page.getByRole("heading", { name: "Notesmith" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AgroSense" })).toHaveCount(0);
  await page.goto("/startups?stage=MVP");
  await expect(page.getByRole("heading", { name: "CampusKart" })).toBeVisible();
  await page.getByRole("heading", { name: "CampusKart" }).click();
  await expect(page.getByRole("heading", { name: "CampusKart" })).toBeVisible();
  await expect(page.getByTestId("startup-hiring")).toHaveAttribute("href", "https://campuskart.example/careers");
  await expect(page.getByTestId("startup-contact")).toHaveAttribute("href", "mailto:hello@campuskart.example");
  await expect(page.getByTestId("startup-open-roles")).toContainText("Campus rider");
  await page.getByRole("link", { name: "Riya Sharma" }).click();
  await expect(page.getByRole("heading", { name: "Riya Sharma" })).toBeVisible();
});

test("student submits a startup and an admin approves it", async ({ page }) => {
  const stamp = Date.now();
  const name = `E2E Startup ${stamp}`;
  await signIn(page, "riya.sharma@vgu.ac.in");
  await page.goto("/startups/new");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="oneLiner"]').fill("A campus tool for sharing lab kits.");
  await page.locator('textarea[name="description"]').fill("Built after waiting a week for a soldering iron.");
  await page.locator('select[name="stage"]').selectOption("Prototype");
  await page.locator('select[name="category"]').selectOption("Campus");
  await page.locator('input[name="contact"]').fill("riya.sharma@vgu.ac.in");
  await page.getByLabel("We're hiring").check();
  await page.locator('input[name="careersUrl"]').fill("https://example.com/e2e-careers");
  await page.locator('input[name="roleTitle"]').fill("Lab helper");
  await page.locator('input[name="roleLink"]').fill("https://example.com/e2e-careers/lab");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await page.waitForURL(/\/startups\/startup-/);
  await expect(page.getByText(/pending/i)).toBeVisible();
  const detail = page.url();
  await signOut(page);

  await page.goto("/startups");
  await expect(page.getByRole("heading", { name })).toHaveCount(0);

  await signIn(page, "alok.kumar@vgu.ac.in");
  await page.goto("/startups");
  const queue = page.getByTestId("approval-queue");
  await expect(queue).toContainText(name);
  await queue.getByRole("button", { name: "Approve" }).first().click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.goto(detail);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByTestId("startup-hiring")).toHaveAttribute("href", "https://example.com/e2e-careers");
  await expect(page.getByTestId("startup-open-roles")).toContainText("Lab helper");
});
