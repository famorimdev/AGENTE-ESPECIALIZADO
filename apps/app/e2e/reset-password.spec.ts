import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";

// Real API + database + Supabase CLI mailbox (Mailpit on :54324). Needs `npm run infra:up && npm run db:migrate`.
// Sign-in is a separate spec, so passwords are verified with pgcrypto (crypt) against the stored bcrypt hash ($2b$ is read as $2a$).
const MAILBOX = "http://127.0.0.1:54324";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OLD = "oldpass123";
const NEW = "newpass456";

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

test.describe("reset password", () => {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const email = `${randomUUID()}@example.com`;
  let userId: string;

  const passwordMatches = async (password: string) =>
    (
      await pool.query<{ ok: boolean }>(
        "select extensions.crypt($2, h) = h as ok from (select replace(password_hash, '$2b$', '$2a$') as h from public.users where id = $1) u",
        [userId, password],
      )
    ).rows[0]!.ok;

  test.beforeAll(async () => {
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, extensions.crypt($2, extensions.gen_salt('bf')), now())
       returning id`,
      [email, OLD],
    );
    userId = rows[0]!.id;
  });

  test.afterAll(async () => {
    await pool.query("delete from public.users where id = $1", [userId]);
    await pool.end();
  });

  test("forgot password -> email -> reset -> new password works, old one fails", async ({
    page,
  }) => {
    expect(await passwordMatches(OLD)).toBe(true);

    await page.goto("/auth/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("status")).toBeVisible();

    await expect
      .poll(
        async () =>
          (await messagesTo(email)).filter((m) => m.subject === "Reset your password").length,
      )
      .toBe(1);
    const reset = (await messagesTo(email)).find((m) => m.subject === "Reset your password")!;
    const link = /http\S*\/auth\/reset-password\?token=[\w-]+/.exec(reset.text)![0];

    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Reset password" })).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/reset-password$/); // token removed from the URL

    await page.getByLabel("New password").fill(NEW);
    await page.getByLabel("Confirm password").fill("different999");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Passwords do not match.")).toBeVisible();

    await page.getByLabel("Confirm password").fill(NEW);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page).toHaveURL(/\/auth\/sign-in$/);

    expect(await passwordMatches(NEW)).toBe(true);
    expect(await passwordMatches(OLD)).toBe(false);

    await expect
      .poll(async () =>
        (await messagesTo(email)).some((m) => m.subject === "Your password was changed"),
      )
      .toBe(true);

    // The link is single use.
    await page.goto(link);
    await page.getByLabel("New password").fill("another789");
    await page.getByLabel("Confirm password").fill("another789");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("This link is invalid or has expired.")).toBeVisible();
    expect(await passwordMatches("another789")).toBe(false);
  });

  test("a link without token offers a new request", async ({ page }) => {
    await page.goto("/auth/reset-password");
    await expect(page.getByText("This link is invalid or has expired.")).toBeVisible();
    await page.getByRole("link", { name: "Request a new link" }).click();
    await expect(page).toHaveURL(/\/auth\/forgot-password$/);
  });
});
