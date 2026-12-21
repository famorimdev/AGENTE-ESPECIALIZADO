import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";

// Real API + database + Supabase CLI mailbox (Mailpit on :54324). Needs `npm run infra:up && npm run db:migrate`.
const MAILBOX = "http://127.0.0.1:54324";
const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const NEUTRAL = "If an account exists for this email, you will receive reset instructions shortly.";

async function messagesTo(email: string): Promise<string[]> {
  const search = await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const { messages } = (await search.json()) as { messages: { ID: string }[] };
  return Promise.all(
    messages.map(async ({ ID }) => {
      const detail = (await (await fetch(`${MAILBOX}/api/v1/message/${ID}`)).json()) as {
        Text: string;
      };
      return detail.Text;
    }),
  );
}

test.describe("forgot password", () => {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const email = `${randomUUID()}@example.com`;
  let userId: string;

  test.beforeAll(async () => {
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, 'hash', now()) returning id`,
      [email],
    );
    userId = rows[0]!.id;
  });

  test.afterAll(async () => {
    await pool.query("delete from public.users where id = $1", [userId]);
    await pool.end();
  });

  test("an existing account receives the reset link by email", async ({ page }) => {
    await page.goto("/auth/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(NEUTRAL)).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );

    await expect.poll(async () => (await messagesTo(email)).length).toBe(1);
    const [text] = await messagesTo(email);
    expect(text).toMatch(/\/auth\/reset-password\?token=[\w-]+/);
  });

  test("an unknown email shows the same screen and delivers nothing", async ({ page }) => {
    const unknown = `${randomUUID()}@example.com`;
    await page.goto("/auth/forgot-password");
    await page.getByLabel("Email").fill(unknown);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(NEUTRAL)).toBeVisible();

    await page.waitForTimeout(1500);
    expect(await messagesTo(unknown)).toHaveLength(0);
  });
});
