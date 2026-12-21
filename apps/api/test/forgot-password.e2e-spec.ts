import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { BackgroundTasks } from "../src/modules/shared/domain/background-tasks.js";
import { InvalidAuthTokenError } from "../src/modules/auth/shared/domain/auth-token.js";
import { AuthTokenManager } from "../src/modules/auth/shared/domain/auth-token-manager.js";
import { TokenHasher } from "../src/modules/auth/shared/domain/token-hasher.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";
import type pg from "pg";

// Requires local infra (`npm run infra:up && npm run db:migrate`); mail goes to the Supabase CLI mailbox.
const MAILBOX = process.env.MAIL_HTTP_URL ?? "http://127.0.0.1:54324";
const NEUTRAL = {
  message: "If an account exists for this email, you will receive reset instructions shortly.",
};

type MailpitMessage = { ID: string };

async function messagesTo(email: string): Promise<{ id: string; text: string }[]> {
  const search = await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
  const body = (await search.json()) as { messages: MailpitMessage[] };
  return Promise.all(
    body.messages.map(async ({ ID }) => {
      const message = await fetch(`${MAILBOX}/api/v1/message/${ID}`);
      const detail = (await message.json()) as { Text: string };
      return { id: ID, text: detail.Text };
    }),
  );
}

describe("POST /api/v1/auth/forgot-password", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let tokens: AuthTokenManager;
  let background: BackgroundTasks;
  let tokenHasher: TokenHasher;
  const created: string[] = [];

  const confirmed = `${randomUUID()}@example.com`;
  const unconfirmed = `${randomUUID()}@example.com`;
  const unknown = `${randomUUID()}@example.com`;

  async function insertUser(email: string, confirmedAt: Date | null) {
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, 'hash', $2) returning id`,
      [email, confirmedAt],
    );
    created.push(rows[0]!.id);
    return rows[0]!.id;
  }

  const post = (email: unknown) =>
    request(app.getHttpServer()).post(`/${API_PREFIX}/auth/forgot-password`).send({ email });

  function tokenFrom(text: string): string {
    const match = /reset-password\?token=([\w-]+)/.exec(text);
    expect(match).not.toBeNull();
    return match![1]!;
  }

  let confirmedId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get<pg.Pool>(DATABASE_POOL);
    tokens = app.get(AuthTokenManager);
    background = app.get(BackgroundTasks);
    tokenHasher = app.get(TokenHasher);
    confirmedId = await insertUser(confirmed, new Date());
    await insertUser(unconfirmed, null);
  });

  afterAll(async () => {
    if (created.length) await pool.query("delete from public.users where id = any($1)", [created]);
    await app.close();
  });

  it("answers identically (200, neutral body) for confirmed, unconfirmed and unknown emails", async () => {
    for (const email of [confirmed, unconfirmed, unknown]) {
      const response = await post(email).expect(200);
      expect(response.body).toEqual(NEUTRAL);
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    await background.whenIdle();
  });

  it("emails a working reset link only to the confirmed account, stored hashed", async () => {
    await post(confirmed.toUpperCase()).expect(200);
    await background.whenIdle();

    const [mail] = await messagesTo(confirmed);
    expect(mail).toBeDefined();
    expect(mail!.text).toContain("Hi Ada,");
    expect(await messagesTo(unconfirmed)).toHaveLength(0);
    expect(await messagesTo(unknown)).toHaveLength(0);

    const token = tokenFrom(mail!.text);
    const { rows } = await pool.query("select * from public.auth_tokens where token_hash = $1", [
      tokenHasher.hash(token),
    ]);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(token);
    await expect(tokens.consume(token, "password_reset")).resolves.toMatchObject({
      userId: confirmedId,
    });
  });

  it("keeps only the latest link valid", async () => {
    const email = `${randomUUID()}@example.com`;
    await insertUser(email, new Date());
    await post(email).expect(200);
    await background.whenIdle();
    await post(email).expect(200);
    await background.whenIdle();

    const messages = await messagesTo(email);
    expect(messages).toHaveLength(2);
    const outcomes = await Promise.allSettled(
      messages.map((m) => tokens.consume(tokenFrom(m.text), "password_reset")),
    );
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const rejected = outcomes.find((o) => o.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(InvalidAuthTokenError);
  });

  it("rejects malformed or missing emails with 400 VALIDATION_ERROR", async () => {
    for (const email of ["not-an-email", "", undefined, 42]) {
      const response = await post(email).expect(400);
      expect(response.body).toMatchObject({
        code: "VALIDATION_ERROR",
        errors: [{ field: "email" }],
      });
    }
  });
});
