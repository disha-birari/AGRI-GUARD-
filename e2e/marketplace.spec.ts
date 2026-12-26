import { test, expect } from "@playwright/test";

test.describe("AgriGuard E2E Marketplace & Safety Flows", () => {
  test("homepage showcases 6-stage marketplace, buyer personas, and honest sample labels", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Complete role-based harvest marketplace.")).toBeVisible();
    for (const role of ["Wholesaler", "Retailer", "Restaurant", "Exporter", "Dealer", "Society"]) {
      await expect(page.getByText(role, { exact: true }).first()).toBeVisible();
    }
    await expect(page.getByText("SAMPLE DATA")).toBeVisible();
    await expect(page.getByText("96.4% Match")).toHaveCount(0);
  });

  test("signup supports buyer role with commercial buyer category selection", async ({ page }) => {
    await page.goto("/signup");
    await page.getByText("Direct Buyer / Society").click();
    await page.getByRole("button", { name: /Continue/i }).click();
    await page.getByPlaceholder("Ramesh Kumar").fill("Test Wholesaler");
    await page.getByPlaceholder("ramesh@farm.in").fill("buyer-e2e@agriguard.in");
    await page.getByPlaceholder("Minimum 6 characters").fill("secure123");
    await page.getByRole("button", { name: /Continue/i }).click();
    await expect(page.getByText("Buyer Category")).toBeVisible();
  });

  test("demo buyer and farmer logins route to isolated role workspaces", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Direct Buyer/i }).click();
    await expect(page).toHaveURL(/\/buyer\/dashboard/);
    await expect(page.getByText("Commercial Buyer & Trade Desk")).toBeVisible();
  });
});
