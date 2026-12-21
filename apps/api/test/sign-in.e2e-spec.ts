import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import bcrypt from "bcrypt";
import request from "supertest";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { MailService } from "../src/modules/mail/application/mail.service.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";

const url = `/${API_PREFIX}/auth/sign-in`;
const PASSWORD = "correct-horse-1";
const INVALID = {
  statusCode: 401,
  code: "INVALID_CREDENTIALS",
  message: "Invalid email or password.",
};

describe("POST /auth/sign-in (e2e)", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let sent: { to: string; subject: string; text: string }[];
  let failMail = false;
  const emails: string[] = [];

  async function newUser(confirmed = true) {
    const email = `${randomUUID()}@example.com`;
    emails.push(email);
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, $2, $3) returning id`,
      [email, await bcrypt.hash(PASSWORD, 4), confirmed ? new Date() : null],
    );
    return { id: rows[0]!.id, email };
  }

  beforeAll(async () => {
    sent = [];
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        send: async (message: { to: string; subject: string; text: string }) => {
          if (failMail) throw new Error("smtp down");
          sent.push(message);
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get(DATABASE_POOL);
  });

  afterAll(async () => {
    await pool.query("delete from public.users where email = any($1)", [emails]);
    await app.close();
  });

  it("signs in, sets the cookie, returns the user and sends the new sign-in email", async () => {
    const user = await newUser();
    sent.length = 0;
    const response = await request(app.getHttpServer())
      .post(url)
      .set("User-Agent", "e2e-agent/1.0")
      .send({ email: `  ${user.email.toUpperCase()} `, password: PASSWORD })
      .expect(200);
    expect(response.body).toEqual({
      id: user.id,
      firstName: "Ada",
      lastName: "Lovelace",
      email: user.email,
    });
    const cookie = (response.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/^session=/);
    expect(cookie).toContain("HttpOnly");
    await request(app.getHttpServer())
      .get(`/${API_PREFIX}/auth/session`)
      .set("Cookie", cookie.split(";")[0]!)
      .expect(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: user.email, subject: "New sign-in to your account" });
    expect(sent[0]!.text).toContain("e2e-agent/1.0");
  });

  it("returns the same 401 for unknown email, wrong password and over-long password", async () => {
    const user = await newUser();
    sent.length = 0;
    for (const payload of [
      { email: `${randomUUID()}@example.com`, password: PASSWORD },
      { email: user.email, password: "wrong-password-1" },
      { email: user.email, password: "a".repeat(100) },
    ]) {
      const response = await request(app.getHttpServer()).post(url).send(payload).expect(401);
      expect(response.body).toEqual(INVALID);
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(sent).toHaveLength(0);
  });

  it("returns 403 EMAIL_NOT_CONFIRMED for a correct password on an unconfirmed account", async () => {
    const user = await newUser(false);
    sent.length = 0;
    const response = await request(app.getHttpServer())
      .post(url)
      .send({ email: user.email, password: PASSWORD })
      .expect(403);
    expect(response.body).toEqual({
      statusCode: 403,
      code: "EMAIL_NOT_CONFIRMED",
      message: "Confirm your email before signing in.",
    });
    expect(response.headers["set-cookie"]).toBeUndefined();
    const created = await pool.query("select 1 from public.sessions where user_id = $1", [user.id]);
    expect(created.rowCount).toBe(0);
    expect(sent).toHaveLength(0);
    // A wrong password on the same account stays neutral.
    const wrong = await request(app.getHttpServer())
      .post(url)
      .send({ email: user.email, password: "wrong-password-1" })
      .expect(401);
    expect(wrong.body).toEqual(INVALID);
  });

  it("validates the payload shape", async () => {
    const response = await request(app.getHttpServer()).post(url).send({}).expect(400);
    expect(response.body).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(response.body.errors).toHaveLength(2);
  });

  it("still signs in when the email cannot be delivered", async () => {
    const user = await newUser();
    failMail = true;
    try {
      await request(app.getHttpServer())
        .post(url)
        .send({ email: user.email, password: PASSWORD })
        .expect(200);
    } finally {
      failMail = false;
    }
  });

  it("last session wins: signing in twice revokes the first with SESSION_REVOKED", async () => {
    const user = await newUser();
    const login = async () => {
      const response = await request(app.getHttpServer())
        .post(url)
        .send({ email: user.email, password: PASSWORD })
        .expect(200);
      return (response.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
    };
    const first = await login();
    const second = await login();
    const revoked = await request(app.getHttpServer())
      .get(`/${API_PREFIX}/auth/session`)
      .set("Cookie", first)
      .expect(401);
    expect(revoked.body).toMatchObject({ code: "SESSION_REVOKED" });
    await request(app.getHttpServer())
      .get(`/${API_PREFIX}/auth/session`)
      .set("Cookie", second)
      .expect(200);
  });
});
