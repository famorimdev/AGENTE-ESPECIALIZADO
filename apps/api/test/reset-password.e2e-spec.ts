import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { SessionManager } from "../src/modules/auth/shared/domain/session-manager.js";
import { AuthTokenManager } from "../src/modules/auth/shared/domain/auth-token-manager.js";
import { PasswordHasher } from "../src/modules/auth/shared/domain/password-hasher.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";
import type pg from "pg";

// Requires local infra (`npm run infra:up && npm run db:migrate`); mail goes to the Supabase CLI mailbox.
const MAILBOX = process.env.MAIL_HTTP_URL ?? "http://127.0.0.1:54324";
const INVALID = {
  statusCode: 400,
  code: "INVALID_TOKEN",
  message: "This link is invalid or has expired.",
};

async function messagesTo(email: string): Promise<string[]> {
  const search = await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const body = (await search.json()) as { messages: { ID: string }[] };
  return Promise.all(
    body.messages.map(async ({ ID }) => {
      const detail = (await (await fetch(`${MAILBOX}/api/v1/message/${ID}`)).json()) as {
        Text: string;
      };
      return detail.Text;
    }),
  );
}

describe("POST /api/v1/auth/reset-password", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let tokens: AuthTokenManager;
  let sessions: SessionManager;
  let passwords: PasswordHasher;
  const created: string[] = [];

  async function insertUser(confirmed = true) {
    const email = `${randomUUID()}@example.com`;
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, $2, $3) returning id`,
      [email, await passwords.hash("oldpass123"), confirmed ? new Date() : null],
    );
    created.push(rows[0]!.id);
    return { id: rows[0]!.id, email };
  }

  const post = (body: unknown) =>
    request(app.getHttpServer())
      .post(`/${API_PREFIX}/auth/reset-password`)
      .send(body as object);
  const payload = (token: string, password = "newpass456") => ({
    token,
    password,
    passwordConfirmation: password,
  });
  const hashOf = async (id: string) =>
    (
      await pool.query<{ password_hash: string }>(
        "select password_hash from public.users where id = $1",
        [id],
      )
    ).rows[0]!.password_hash;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get<pg.Pool>(DATABASE_POOL);
    tokens = app.get(AuthTokenManager);
    sessions = app.get(SessionManager);
    passwords = app.get(PasswordHasher);
  });

  afterAll(async () => {
    if (created.length) await pool.query("delete from public.users where id = any($1)", [created]);
    await app.close();
  });

  it("changes the password, burns the token, revokes sessions, signs nobody in and emails", async () => {
    const user = await insertUser();
    const { token: sessionToken } = await sessions.create(user.id);
    const token = await tokens.issue(user.id, "password_reset");

    const response = await post(payload(token)).expect(204);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(response.text).toBe("");

    const hash = await hashOf(user.id);
    expect(await passwords.compare("newpass456", hash)).toBe(true);
    expect(await passwords.compare("oldpass123", hash)).toBe(false);
    await expect(sessions.validate(sessionToken)).rejects.toMatchObject({
      code: "SESSION_REVOKED",
    });
    const { rows } = await pool.query(
      "select 1 from public.sessions where user_id = $1 and revoked_at is null",
      [user.id],
    );
    expect(rows).toHaveLength(0);

    await post(payload(token))
      .expect(400)
      .expect(({ body }) => expect(body).toEqual(INVALID));

    const [mail] = await (async () => {
      for (let i = 0; i < 20; i++) {
        const found = await messagesTo(user.email);
        if (found.length) return found;
        await new Promise((r) => setTimeout(r, 100));
      }
      return [];
    })();
    expect(mail).toContain("Your password was changed");
    expect(mail).toContain("/auth/forgot-password");
    expect(mail).toContain("UTC");
  });

  it("lets only one of many concurrent requests succeed", async () => {
    const user = await insertUser();
    const token = await tokens.issue(user.id, "password_reset");
    const results = await Promise.all(
      Array.from({ length: 5 }, () => post(payload(token)).then((r) => r.status)),
    );
    expect(results.filter((s) => s === 204)).toHaveLength(1);
    expect(results.filter((s) => s === 400)).toHaveLength(4);
  });

  it("rejects a mismatched confirmation without burning the token", async () => {
    const user = await insertUser();
    const token = await tokens.issue(user.id, "password_reset");
    const before = await hashOf(user.id);
    const response = await post({
      token,
      password: "newpass456",
      passwordConfirmation: "nope1234",
    }).expect(400);
    expect(response.body).toMatchObject({
      code: "VALIDATION_ERROR",
      errors: [{ field: "passwordConfirmation" }],
    });
    expect(await hashOf(user.id)).toBe(before);
    await post(payload(token)).expect(204);
  });

  it("applies the password policy", async () => {
    const user = await insertUser();
    const token = await tokens.issue(user.id, "password_reset");
    const response = await post(payload(token, "short")).expect(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors[0].field).toBe("password");
  });

  it("answers INVALID_TOKEN for unknown, missing, expired, wrong-type and unconfirmed cases", async () => {
    const user = await insertUser();
    const expired = await tokens.issue(user.id, "password_reset", -1000);
    const wrongType = await tokens.issue(user.id, "email_confirmation");
    const stranger = await insertUser(false);
    const unconfirmedToken = await tokens.issue(stranger.id, "password_reset");

    for (const body of [
      payload("unknown-token"),
      { password: "newpass456", passwordConfirmation: "newpass456" },
      payload(expired),
      payload(wrongType),
      payload(unconfirmedToken),
    ]) {
      const response = await post(body).expect(400);
      expect(response.body).toEqual(INVALID);
    }
    const { rows } = await pool.query<{ email_confirmed_at: Date | null }>(
      "select email_confirmed_at from public.users where id = $1",
      [stranger.id],
    );
    expect(rows[0]!.email_confirmed_at).toBeNull();
  });

  it("does not accept the token from the query string", async () => {
    const user = await insertUser();
    const token = await tokens.issue(user.id, "password_reset");
    await request(app.getHttpServer())
      .post(`/${API_PREFIX}/auth/reset-password?token=${token}`)
      .send({ password: "newpass456", passwordConfirmation: "newpass456" })
      .expect(400)
      .expect(({ body }) => expect(body).toEqual(INVALID));
  });
});
