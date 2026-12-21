import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { Logger, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { AuthTokenManager } from "../src/modules/auth/shared/domain/auth-token-manager.js";
import {
  MailDeliveryError,
  MailSender,
  type MailMessage,
} from "../src/modules/mail/domain/mail.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";

const url = `/${API_PREFIX}/auth/sign-up`;
const NEUTRAL = { message: "Check your email to confirm your account." };

class CapturingSender extends MailSender {
  sent: MailMessage[] = [];
  fail = false;
  async send(message: MailMessage) {
    if (this.fail) throw new MailDeliveryError(new Error("smtp down"));
    this.sent.push(message);
  }
  to(email: string) {
    return this.sent.filter((m) => m.to === email);
  }
}

const tokenFrom = (message: MailMessage) => {
  const match = /confirm-account\?token=([A-Za-z0-9_-]+)/.exec(message.text);
  if (!match) throw new Error("token link not found");
  return match[1]!;
};

describe("POST /auth/sign-up (e2e)", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let tokens: AuthTokenManager;
  const sender = new CapturingSender();
  const emails: string[] = [];
  const newEmail = () => {
    const email = `${randomUUID()}@example.com`;
    emails.push(email);
    return email;
  };
  const body = (email: string, extra: Record<string, unknown> = {}) => ({
    firstName: "Ada",
    lastName: "Lovelace",
    email,
    password: "correct-horse-1",
    ...extra,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailSender)
      .useValue(sender)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get(DATABASE_POOL);
    tokens = app.get(AuthTokenManager);
  });

  afterEach(() => {
    sender.fail = false;
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await pool.query("delete from public.users where email = any($1)", [emails]);
    await app.close();
  });

  it("creates a pending account, answers 201 without session or cookie, and emails a consumable token", async () => {
    const email = newEmail();
    const logs: string[] = [];
    for (const level of ["log", "warn", "error", "debug", "verbose"] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        logs.push(args.map(String).join(" "));
      });
    }

    const response = await request(app.getHttpServer())
      .post(url)
      .send(body(email, { email: `  ${email.toUpperCase()} ` }))
      .expect(201);
    expect(response.body).toEqual(NEUTRAL);
    expect(response.headers["set-cookie"]).toBeUndefined();

    const { rows } = await pool.query("select * from public.users where email = $1", [email]);
    expect(rows).toHaveLength(1);
    expect(rows[0].email_confirmed_at).toBeNull();
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$12\$/);
    const sessions = await pool.query("select 1 from public.sessions where user_id = $1", [
      rows[0].id,
    ]);
    expect(sessions.rowCount).toBe(0);

    const [message] = sender.to(email);
    expect(sender.to(email)).toHaveLength(1);
    expect(message!.subject).toBe("Confirm your account");
    expect(message!.html).toContain("/auth/confirm-account?token=");
    const token = tokenFrom(message!);

    // Nothing sensitive reaches logs or the database in plain text.
    const everything = logs.join("\n");
    expect(everything).not.toContain(token);
    expect(everything).not.toContain("correct-horse-1");
    const stored = await pool.query(
      "select token_hash from public.auth_tokens where user_id = $1",
      [rows[0].id],
    );
    expect(stored.rows[0].token_hash).not.toBe(token);
    expect(JSON.stringify(rows[0])).not.toContain("correct-horse-1");

    // The emailed token is valid exactly once, for the right type.
    const consumed = await tokens.consume(token, "email_confirmation");
    expect(consumed.userId).toBe(rows[0].id);
    await expect(tokens.consume(token, "email_confirmation")).rejects.toThrow();
  });

  it("issues a token that expires in 24 hours", async () => {
    const email = newEmail();
    await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    const { rows } = await pool.query(
      `select extract(epoch from (t.expires_at - t.created_at)) as seconds
         from public.auth_tokens t join public.users u on u.id = t.user_id where u.email = $1`,
      [email],
    );
    expect(Math.round(Number(rows[0].seconds))).toBe(24 * 3600);
  });

  it("answers identically for a confirmed email and creates nothing", async () => {
    const email = newEmail();
    const first = await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    await pool.query("update public.users set email_confirmed_at = now() where email = $1", [
      email,
    ]);
    const before = sender.sent.length;

    const again = await request(app.getHttpServer())
      .post(url)
      .send(body(email, { password: "another-pass-2" }))
      .expect(201);
    expect(again.body).toEqual(first.body);
    expect(again.status).toBe(first.status);
    expect(sender.sent.length).toBe(before);
    const { rows } = await pool.query(
      "select count(*)::int as n from public.users where email = $1",
      [email],
    );
    expect(rows[0].n).toBe(1);
  });

  it("re-issues the token for an unconfirmed email, invalidating the previous one", async () => {
    const email = newEmail();
    await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    const firstToken = tokenFrom(sender.to(email)[0]!);
    const again = await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    expect(again.body).toEqual(NEUTRAL);
    expect(sender.to(email)).toHaveLength(2);
    const secondToken = tokenFrom(sender.to(email)[1]!);
    expect(secondToken).not.toBe(firstToken);
    await expect(tokens.consume(firstToken, "email_confirmation")).rejects.toThrow();
    await expect(tokens.consume(secondToken, "email_confirmation")).resolves.toBeDefined();
  });

  it("handles concurrent double submits with a single account", async () => {
    const email = newEmail();
    const results = await Promise.all([
      request(app.getHttpServer()).post(url).send(body(email)),
      request(app.getHttpServer()).post(url).send(body(email)),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    const { rows } = await pool.query(
      "select count(*)::int as n from public.users where email = $1",
      [email],
    );
    expect(rows[0].n).toBe(1);
  });

  it("returns 400 VALIDATION_ERROR with field errors", async () => {
    const response = await request(app.getHttpServer())
      .post(url)
      .send({ firstName: "", lastName: "x".repeat(81), email: "nope", password: "a1".repeat(40) })
      .expect(400);
    expect(response.body).toMatchObject({ code: "VALIDATION_ERROR" });
    const fields = response.body.errors.map((e: { field: string }) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["firstName", "lastName", "email", "password"]));
    expect(response.body.errors[0]).toEqual({
      field: expect.any(String),
      message: expect.any(String),
    });
    await request(app.getHttpServer()).post(url).expect(400);
  });

  it("keeps the account and answers 201 when the email cannot be sent, logging no secrets", async () => {
    const email = newEmail();
    sender.fail = true;
    const errors: string[] = [];
    vi.spyOn(Logger.prototype, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    });
    const response = await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    expect(response.body).toEqual(NEUTRAL);
    expect(errors.join("\n")).toContain("Failed to send confirmation email");
    expect(errors.join("\n")).not.toContain("correct-horse-1");
    const { rows } = await pool.query("select 1 from public.users where email = $1", [email]);
    expect(rows).toHaveLength(1);

    // Signing up again re-issues the token.
    sender.fail = false;
    await request(app.getHttpServer()).post(url).send(body(email)).expect(201);
    expect(sender.to(email)).toHaveLength(1);
  });
});
