import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { Controller, Get, Module, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../src/app.module.js";
import { API_PREFIX, configureApp } from "../src/app.setup.js";
import { SessionManager } from "../src/modules/auth/shared/domain/session-manager.js";
import { DATABASE_POOL } from "../src/modules/shared/infrastructure/database.module.js";
import type pg from "pg";

// A route declared without @Public(): proves new routes are private by default.
@Controller("private-probe")
class PrivateProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

@Module({ controllers: [PrivateProbeController] })
class ProbeModule {}

const url = (path: string) => `/${API_PREFIX}${path}`;

describe("session and route protection (e2e)", () => {
  let app: INestApplication;
  let pool: pg.Pool;
  let sessions: SessionManager;
  let userId: string;

  const cookie = (token: string) => [`session=${token}`];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, ProbeModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = app.get(DATABASE_POOL);
    sessions = app.get(SessionManager);
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash)
       values ('Ada', 'Lovelace', $1, 'hash') returning id`,
      [`${randomUUID()}@example.com`],
    );
    userId = rows[0]!.id;
  });

  afterAll(async () => {
    await pool.query("delete from public.users where id = $1", [userId]);
    await app.close();
  });

  it("keeps the root route public and routes without @Public() private", async () => {
    await request(app.getHttpServer()).get(url("")).expect(200);
    const response = await request(app.getHttpServer()).get(url("/private-probe")).expect(401);
    expect(response.body).toMatchObject({ statusCode: 401, code: "UNAUTHENTICATED" });
  });

  it("returns 401 UNAUTHENTICATED without a cookie or with a tampered one, clearing the cookie", async () => {
    const none = await request(app.getHttpServer()).get(url("/auth/session")).expect(401);
    expect(none.body.code).toBe("UNAUTHENTICATED");
    const tampered = await request(app.getHttpServer())
      .get(url("/auth/session"))
      .set("Cookie", cookie("tampered-token"))
      .expect(401);
    expect(tampered.body.code).toBe("UNAUTHENTICATED");
    expect(String(tampered.headers["set-cookie"])).toMatch(/session=;/);
  });

  it("returns the current user for a valid session", async () => {
    const { token } = await sessions.create(userId);
    const response = await request(app.getHttpServer())
      .get(url("/auth/session"))
      .set("Cookie", cookie(token))
      .expect(200);
    expect(response.body).toEqual({
      id: userId,
      firstName: "Ada",
      lastName: "Lovelace",
      email: expect.stringContaining("@example.com"),
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/i);
  });

  it("returns 401 SESSION_REVOKED for the old session after a new login", async () => {
    const first = await sessions.create(userId);
    await sessions.create(userId);
    const response = await request(app.getHttpServer())
      .get(url("/auth/session"))
      .set("Cookie", cookie(first.token))
      .expect(401);
    expect(response.body).toMatchObject({ statusCode: 401, code: "SESSION_REVOKED" });
  });

  it("signs out: revokes the session, clears the cookie and answers 204", async () => {
    const { token } = await sessions.create(userId);
    const response = await request(app.getHttpServer())
      .post(url("/auth/sign-out"))
      .set("Cookie", cookie(token))
      .expect(204);
    expect(String(response.headers["set-cookie"])).toMatch(/session=;/);
    const after = await request(app.getHttpServer())
      .get(url("/auth/session"))
      .set("Cookie", cookie(token))
      .expect(401);
    expect(after.body.code).toBe("SESSION_REVOKED");
  });

  it("sign-out is idempotent without a session", async () => {
    await request(app.getHttpServer()).post(url("/auth/sign-out")).expect(204);
  });

  it("sets cookie attributes on the session cookie helper path (HttpOnly, SameSite=Lax)", async () => {
    const response = await request(app.getHttpServer()).post(url("/auth/sign-out")).expect(204);
    expect(String(response.headers["set-cookie"])).toMatch(/HttpOnly/);
    expect(String(response.headers["set-cookie"])).toMatch(/SameSite=Lax/);
  });
});
