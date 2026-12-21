import { expect, test } from "@playwright/test";

test("home renders the hello world heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Hello World" })).toBeVisible();
});
