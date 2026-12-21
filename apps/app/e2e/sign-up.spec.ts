import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// Real flow: requires the API on :3000 and local infra (`npm run infra:up`, `npm run db:migrate`).
// Emails are read from the Supabase CLI mail server (Inbucket, HTTP :54324).
const MAIL_API = process.env.MAIL_API_URL ?? "http://127.0.0.1:54324";

async function noSession(page: Page) {
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({
      status: 401,
      json: { statusCode: 401, code: "UNAUTHENTICATED", message: "Authentication required" },
    }),
  );
}

async function fillForm(page: Page, email: string, password = "correct-horse-1") {
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
}

async function findMessageText(email: string): Promise<string> {
  const query = encodeURIComponent(`to:${email}`);
  let id: string | undefined;
  await expect
    .poll(async () => {
      const response = await fetch(`${MAIL_API}/api/v1/search?query=${query}`);
      const body = (await response.json()) as { messages: { ID: string }[] };
      id = body.messages[0]?.ID;
      return id;
    })
    .toBeTruthy();
  const response = await fetch(`${MAIL_API}/api/v1/message/${id}`);
  const message = (await response.json()) as { Text: string; HTML: string };
  expect(message.HTML).toContain("/auth/confirm-account?token=");
  return message.Text;
}

test.beforeEach(({ page }) => noSession(page));

test("sign-up sends a confirmation email with a valid link", async ({ page }) => {
  const email = `${randomUUID()}@example.com`;
  await page.goto("/auth/sign-up");
  await fillForm(page, email);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Check your email" })).toBeFocused();
  await expect(page.getByRole("status")).toContainText("Check your email to confirm your account.");

  const text = await findMessageText(email);
  expect(text).toMatch(/https?:\/\/[^\s]+\/auth\/confirm-account\?token=[A-Za-z0-9_-]+/);
});

test("shows validation errors per field and recovers", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("First name")).toBeFocused();
  await expect(page.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Email is required.")).toBeVisible();

  await fillForm(page, "not-an-email", "short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Password must have at least 8 characters.")).toBeVisible();
});

test("an existing email gets the same neutral screen", async ({ page }) => {
  const email = `${randomUUID()}@example.com`;
  for (let i = 0; i < 2; i++) {
    await page.goto("/auth/sign-up");
    await fillForm(page, email);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  }
});

test("links to sign in and has no horizontal scroll on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/auth/sign-up");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/auth/sign-in",
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
