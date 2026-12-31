import { test, expect, type Page } from "@playwright/test";

let ipSeq = 80;

test.beforeEach(async ({ page }, testInfo) => {
  ipSeq += 1;
  const subnet = testInfo.project.name === "mobile" ? "192.0.2" : "203.0.113";
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `${subnet}.${(ipSeq % 200) + 1}` });
});

async function signIn(page: Page, email: string) {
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

async function signOut(page: Page) {
  await page.request.post("/api/auth", { data: { action: "logout" } });
}

function expectPrivateCache(cacheControl: string | undefined) {
  expect(cacheControl || "").toContain("private");
  expect(cacheControl || "").toContain("no-store");
  expect(cacheControl || "").not.toContain("public");
}

test("guests are sent to sign in before the startups directory", async ({ page }) => {
  const guest = await page.request.get("/startups", { maxRedirects: 0 });
  expectPrivateCache(guest.headers()["cache-control"]);
  await page.goto("/startups");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("signed-in students can browse, search, filter, and follow a startup", async ({ page }) => {
  await signIn(page, "riya.sharma@vgu.ac.in");
  const directory = await page.request.get("/startups");
  expectPrivateCache(directory.headers()["cache-control"]);
  await page.goto("/startups");
  await expect(page.getByRole("heading", { name: "VGU Startups" })).toBeVisible();
  await expect(page.getByTestId("startup-featured")).toContainText("KisanPulse");
  await expect(page.getByRole("heading", { name: "ChaiRoute" })).toBeVisible();
  await page.getByTestId("startup-search").getByPlaceholder("Search startups, founders, domains…").fill("chai");
  await page.getByTestId("startup-search").locator("input[name=q]").press("Enter");
  await expect(page.getByRole("heading", { name: "ChaiRoute" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "KisanPulse" })).toHaveCount(0);
  await page.goto("/startups?category=EdTech");
  await expect(page.getByRole("heading", { name: "CodeSathi" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ChaiRoute" })).toHaveCount(0);
  await page.goto("/startups?stage=MVP");
  await expect(page.getByRole("heading", { name: "KisanPulse" })).toBeVisible();
  await page.goto("/startups?q=FinTech");
  await expect(page.getByTestId("startup-empty")).toContainText("No startups match");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByTestId("startup-featured")).toContainText("KisanPulse");
  await page.getByTestId("startup-featured").getByRole("link", { name: "Explore venture →" }).click();
  await expect(page).toHaveURL(/\/startups\/startup-/);
  await expect(page.getByRole("heading", { name: "KisanPulse" })).toBeVisible();
  await expect(page.getByTestId("startup-contact")).toHaveAttribute("href", "mailto:founders@kisanpulse.in");
  await expect(page.getByTestId("startup-open-roles")).toContainText("Frontend Intern");
  const follow = page.getByTestId("startup-follow");
  if ((await follow.textContent())?.includes("Follow ·")) {
    await follow.click();
  }
  await expect(follow).toContainText("Following");
  await expect(follow).not.toContainText("· 0");
  await page.getByRole("link", { name: /Aarav Sharma/ }).click();
  await expect(page.getByRole("heading", { name: "Riya Sharma" })).toBeVisible();
});

test("a failed startup submission keeps the entered values", async ({ page }) => {
  await signIn(page, "riya.sharma@vgu.ac.in");
  await page.goto("/startups/new");
  await page.locator('input[name="name"]').fill("Keep My Startup");
  await page.locator('input[name="oneLiner"]').fill("A campus tool for sharing lab kits.");
  await page.locator('textarea[name="description"]').fill("Built after waiting a week for a soldering iron.");
  await page.locator('input[name="contact"]').fill("riya.sharma@vgu.ac.in");
  await page.locator('input[name="logo"]').setInputFiles({
    name: "too-big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(2 * 1024 * 1024 + 20, 1),
  });
  await page.getByRole("button", { name: "Submit startup for review" }).click();
  await expect(page.getByTestId("startup-submit-error")).toContainText("2 MB");
  await expect(page.locator('input[name="name"]')).toHaveValue("Keep My Startup");
  await expect(page.locator('input[name="oneLiner"]')).toHaveValue("A campus tool for sharing lab kits.");
  await expect(page.locator('textarea[name="description"]')).toHaveValue("Built after waiting a week for a soldering iron.");
  await expect(page.locator('input[name="contact"]')).toHaveValue("riya.sharma@vgu.ac.in");
});

test("student submits a startup and an admin approves it", async ({ page }) => {
  const stamp = Date.now();
  const name = `E2E Startup ${stamp}`;
  await signIn(page, "riya.sharma@vgu.ac.in");
  await page.goto("/startups/new");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="oneLiner"]').fill("A campus tool for sharing lab kits.");
  await page.locator('textarea[name="description"]').fill("Built after waiting a week for a soldering iron.");
  await page.getByRole("button", { name: "Campus" }).click();
  await page.locator('input[name="founders"]').fill("Riya Sharma (B.Tech CSE '26)");
  await page.locator('input[name="contact"]').fill("riya.sharma@vgu.ac.in");
  await page.getByLabel("Hiring / open roles").check();
  await page.locator('input[name="roleTitle"]').fill("Lab helper");
  await page.locator('input[name="roleApply"]').fill("riya.sharma@vgu.ac.in");
  await page.getByRole("button", { name: "Submit startup for review" }).click();
  await expect(page.getByTestId("startup-pending")).toContainText("Pending review");
  await signOut(page);

  await signIn(page, "riya.sharma@vgu.ac.in");
  await page.goto("/startups");
  await expect(page.getByRole("heading", { name })).toHaveCount(0);
  await signOut(page);

  await signIn(page, "alok.kumar@vgu.ac.in");
  await page.goto("/admin/startups");
  const review = page.getByTestId("startup-review");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(review.getByRole("heading", { name })).toBeVisible();
  await review.getByRole("button", { name: "Approve & publish" }).click();
  await page.goto("/startups");
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("heading", { name }).click();
  await expect(page.getByTestId("startup-open-roles")).toContainText("Lab helper");
});
