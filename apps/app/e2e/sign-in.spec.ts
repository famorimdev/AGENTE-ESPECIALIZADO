import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";

// Real API + database + Supabase CLI mailbox (:54324). Needs `npm run infra:up && npm run db:migrate`.
const MAILBOX = process.env.MAIL_API_URL ?? "http://127.0.0.1:54324";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const PASSWORD = "correct-horse-1";

async function messagesTo(email: string): Promise<{ subject: string; text: string }[]> {
  const search = await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const { messages } = (await search.json()) as { messages: { ID: string }[] };
  return Promise.all(
    messages.map(async ({ ID }) => {
      const detail = (await (await fetch(`${MAILBOX}/api/v1/message/${ID}`)).json()) as {
        Text: string;
        Subject: string;
      };
      return { subject: detail.Subject, text: detail.Text };
    }),
  );
}

test.describe("sign in", () => {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const confirmed = `${randomUUID()}@example.com`;
  const pending = `${randomUUID()}@example.com`;

  test.beforeAll(async () => {
    for (const [email, isConfirmed] of [
      [confirmed, true],
      [pending, false],
    ] as const) {
      await pool.query(
        `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
         values ('Ada', 'Lovelace', $1, extensions.crypt($2, extensions.gen_salt('bf')), $3)`,
        [email, PASSWORD, isConfirmed ? new Date() : null],
      );
    }
  });

  test.afterAll(async () => {
    await pool.query("delete from public.users where email = any($1)", [[confirmed, pending]]);
    await pool.end();
  });

  test("signs in, lands on /app and receives the new sign-in email", async ({ page }) => {
    await page.goto("/auth/sign-in");
    await page.getByLabel("Email").fill(confirmed);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: /Welcome, Ada Lovelace/ })).toBeVisible();

    await expect
      .poll(async () =>
        (await messagesTo(confirmed)).some((m) => m.subject === "New sign-in to your account"),
      )
      .toBe(true);
    const mail = (await messagesTo(confirmed)).find(
      (m) => m.subject === "New sign-in to your account",
    )!;
    expect(mail.text).toContain("/auth/forgot-password");

    // An already signed-in person is sent away from /auth/sign-in.
    await page.goto("/auth/sign-in");
    await expect(page).toHaveURL(/\/app$/);
  });

  test("shows a neutral error for wrong credentials and a clear one for unconfirmed accounts", async ({
    page,
  }) => {
    await page.goto("/auth/sign-in");
    await page.getByLabel("Email").fill(confirmed);
    await page.getByLabel("Password").fill("wrong-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Invalid email or password.");
    await expect(page).toHaveURL(/\/auth\/sign-in$/);

    await page.getByLabel("Email").fill(pending);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Confirm your email before signing in.");
  });

  test("shows the password-changed notice after a reset and has no horizontal overflow on mobile", async ({
    page,
  }) => {
    await page.route("**/api/v1/auth/session", (route) =>
      route.fulfill({
        status: 401,
        json: { statusCode: 401, code: "UNAUTHENTICATED", message: "Authentication required" },
      }),
    );
    await page.goto("/auth/sign-in");
    await expect(page.getByRole("status")).toHaveCount(0);
    await page.evaluate(() => {
      window.history.replaceState({ usr: { passwordChanged: true }, key: "x", idx: 0 }, "");
    });
    await page.reload();
    await expect(page.getByRole("status")).toHaveText(
      "Your password was changed. Sign in with your new password.",
    );

    await page.setViewportSize({ width: 360, height: 640 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
