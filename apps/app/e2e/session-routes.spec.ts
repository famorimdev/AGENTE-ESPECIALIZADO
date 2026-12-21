import { expect, test, type Page } from "@playwright/test";

const user = { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

/** Mocks the session endpoint so the redirects are tested independently of the API. */
async function mockSession(page: Page, signedIn: boolean) {
  let active = signedIn;
  await page.route("**/api/v1/auth/session", (route) =>
    active
      ? route.fulfill({ status: 200, json: user })
      : route.fulfill({
          status: 401,
          json: { statusCode: 401, code: "UNAUTHENTICATED", message: "Authentication required" },
        }),
  );
  await page.route("**/api/v1/auth/sign-out", (route) => {
    active = false;
    return route.fulfill({ status: 204 });
  });
}

test.describe("without a session", () => {
  test.beforeEach(({ page }) => mockSession(page, false));

  test("/app redirects to /auth/sign-in", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("/ redirects to /auth/sign-in", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });

  test("public auth routes stay reachable", async ({ page }) => {
    for (const path of ["sign-up", "forgot-password", "reset-password", "confirm-account"]) {
      await page.goto(`/auth/${path}`);
      await expect(page).toHaveURL(new RegExp(`/auth/${path}$`));
    }
  });

  test("unknown routes show the 404 page", async ({ page }) => {
    await page.goto("/does-not-exist");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

test.describe("with a session", () => {
  test.beforeEach(({ page }) => mockSession(page, true));

  test("/ and /auth/* redirect to /app", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/auth/sign-in");
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ada Lovelace");
  });

  test("sign-out leads to /auth/sign-in", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);
  });
});
