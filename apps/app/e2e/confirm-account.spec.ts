import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// Real flow: requires the API on :3000 and local infra (`npm run infra:up`, `npm run db:migrate`).
// Emails are read from the Supabase CLI mail server (Inbucket, HTTP :54324).
const MAIL_API = process.env.MAIL_API_URL ?? "http://127.0.0.1:54324";

async function signUp(page: Page, email: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
}

async function confirmationPath(email: string): Promise<string> {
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
  const message = (await response.json()) as { Text: string };
  const match = /https?:\/\/[^\s/]+(\/auth\/confirm-account\?token=[A-Za-z0-9_-]+)/.exec(
    message.Text,
  );
  expect(match).not.toBeNull();
  return match![1]!;
}

test("sign-up, open the emailed link and land on /app signed in", async ({ page }) => {
  const email = `${randomUUID()}@example.com`;
  await signUp(page, email);
  const path = await confirmationPath(email);

  await page.goto(path);
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: /Welcome, Ada Lovelace/ })).toBeVisible();
  // The token never stays in history.
  expect(page.url()).not.toContain("token=");

  // Reloading keeps the session (cookie), proving it was really created.
  await page.reload();
  await expect(page.getByRole("heading", { name: /Welcome, Ada Lovelace/ })).toBeVisible();
});

test("the same link cannot be used twice", async ({ page, context }) => {
  const email = `${randomUUID()}@example.com`;
  await signUp(page, email);
  const path = await confirmationPath(email);

  await page.goto(path);
  await expect(page).toHaveURL(/\/app$/);
  await context.clearCookies();

  await page.goto(path);
  await expect(page.getByRole("alert")).toHaveText("This link is invalid or has expired.");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/auth/sign-in",
  );
  await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute(
    "href",
    "/auth/sign-up",
  );
});

test("a missing token shows the error without calling the API", async ({ page }) => {
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({
      status: 401,
      json: { statusCode: 401, code: "UNAUTHENTICATED", message: "Authentication required" },
    }),
  );
  let called = false;
  await page.route("**/api/v1/auth/confirm-account", (route) => {
    called = true;
    return route.abort();
  });
  await page.goto("/auth/confirm-account");
  await expect(page.getByRole("alert")).toHaveText("This link is invalid or has expired.");
  expect(called).toBe(false);

  await page.setViewportSize({ width: 360, height: 640 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
