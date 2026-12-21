import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { SessionManager } from "../src/modules/auth/shared/domain/session-manager.js";
import { AuthTokenManager } from "../src/modules/auth/shared/domain/auth-token-manager.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";

const url = `/${API_PREFIX}/auth/confirm-account`;
const INVALID = {
  statusCode: 400,
  code: "INVALID_TOKEN",
  message: "This link is invalid or has expired.",
};

describe("POST /auth/confirm-account (e2e)", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let tokens: AuthTokenManager;
  let sessions: SessionManager;
  const emails: string[] = [];

  async function newUser(confirmed = false) {
    const email = `${randomUUID()}@example.com`;
    emails.push(email);
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash, email_confirmed_at)
       values ('Ada', 'Lovelace', $1, 'hash', $2) returning id`,
      [email, confirmed ? new Date("2026-01-01T00:00:00Z") : null],
    );
    return { id: rows[0]!.id, email };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get(DATABASE_POOL);
    tokens = app.get(AuthTokenManager);
    sessions = app.get(SessionManager);
  });

  afterAll(async () => {
    await pool.query("delete from public.users where email = any($1)", [emails]);
    await app.close();
  });

  it("confirms the account, sets the session cookie and returns the user", async () => {
    const user = await newUser();
    const token = await tokens.issue(user.id, "email_confirmation");
    const response = await request(app.getHttpServer()).post(url).send({ token }).expect(200);
    expect(response.body).toEqual({
      id: user.id,
      firstName: "Ada",
      lastName: "Lovelace",
      email: user.email,
    });
    const cookie = (response.headers["set-cookie"] as unknown as string[])[0]!;
    expect(cookie).toMatch(/^session=/);
    expect(cookie).toContain("HttpOnly");

    const { rows } = await pool.query("select email_confirmed_at from public.users where id = $1", [
      user.id,
    ]);
    expect(rows[0].email_confirmed_at).not.toBeNull();

    // The cookie authenticates the person.
    await request(app.getHttpServer())
      .get(`/${API_PREFIX}/auth/session`)
      .set("Cookie", cookie.split(";")[0]!)
      .expect(200);
  });

  it("is single-use, even for concurrent calls", async () => {
    const user = await newUser();
    const token = await tokens.issue(user.id, "email_confirmation");
    const results = await Promise.all([
      request(app.getHttpServer()).post(url).send({ token }),
      request(app.getHttpServer()).post(url).send({ token }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    const loser = results.find((r) => r.status === 400)!;
    expect(loser.body).toEqual(INVALID);
    expect(loser.headers["set-cookie"]).toBeUndefined();
    const again = await request(app.getHttpServer()).post(url).send({ token }).expect(400);
    expect(again.body).toEqual(INVALID);
  });

  it("rejects unknown, expired, mistyped and missing tokens with the same body and no session", async () => {
    const user = await newUser();
    const expired = await tokens.issue(user.id, "email_confirmation", -1000);
    const wrongType = await tokens.issue(user.id, "password_reset");
    for (const payload of [
      { token: "nope" },
      { token: expired },
      { token: wrongType },
      { token: 42 },
      {},
    ]) {
      const response = await request(app.getHttpServer()).post(url).send(payload).expect(400);
      expect(response.body).toEqual(INVALID);
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    await request(app.getHttpServer()).post(url).expect(400);
    const { rows } = await pool.query("select email_confirmed_at from public.users where id = $1", [
      user.id,
    ]);
    expect(rows[0].email_confirmed_at).toBeNull();
    const created = await pool.query("select 1 from public.sessions where user_id = $1", [user.id]);
    expect(created.rowCount).toBe(0);
  });

  it("does not answer to GET", async () => {
    await request(app.getHttpServer()).get(`${url}?token=x`).expect(404);
  });

  it("confirms idempotently an already confirmed account and keeps its timestamp", async () => {
    const user = await newUser(true);
    const token = await tokens.issue(user.id, "email_confirmation");
    await request(app.getHttpServer()).post(url).send({ token }).expect(200);
    const { rows } = await pool.query("select email_confirmed_at from public.users where id = $1", [
      user.id,
    ]);
    expect(new Date(rows[0].email_confirmed_at).toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("replaces the previous session (last session wins)", async () => {
    const user = await newUser(true);
    const previous = await sessions.create(user.id);
    const token = await tokens.issue(user.id, "email_confirmation");
    await request(app.getHttpServer()).post(url).send({ token }).expect(200);
    await expect(sessions.validate(previous.token)).rejects.toMatchObject({
      code: "SESSION_REVOKED",
    });
    const { rows } = await pool.query(
      "select count(*)::int as n from public.sessions where user_id = $1 and revoked_at is null",
      [user.id],
    );
    expect(rows[0].n).toBe(1);
  });
});
