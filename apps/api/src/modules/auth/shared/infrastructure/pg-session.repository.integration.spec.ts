import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SessionManager } from "../domain/session-manager.js";
import { CryptoTokenGenerator } from "./crypto-token-generator.js";
import { Sha256TokenHasher } from "./sha256-token-hasher.js";
import { createDatabasePool } from "../../../shared/infrastructure/database.module.js";
import { PgSessionRepository } from "./pg-session.repository.js";

// Requires local infra with migrations applied (`npm run infra:up && npm run db:migrate`).
describe("SessionManager + PgSessionRepository (integration)", () => {
  const pool = createDatabasePool();
  const service = new SessionManager(
    new PgSessionRepository(pool),
    new CryptoTokenGenerator(),
    new Sha256TokenHasher(),
  );
  let userId: string;

  const activeCount = async () => {
    const { rows } = await pool.query<{ count: string }>(
      "select count(*) from public.sessions where user_id = $1 and revoked_at is null",
      [userId],
    );
    return Number(rows[0]!.count);
  };

  beforeAll(async () => {
    const { rows } = await pool.query<{ id: string }>(
      `insert into public.users (first_name, last_name, email, password_hash)
       values ('Test', 'User', $1, 'hash') returning id`,
      [`${randomUUID()}@example.com`],
    );
    userId = rows[0]!.id;
  });

  afterAll(async () => {
    await pool.query("delete from public.users where id = $1", [userId]);
    await pool.end();
  });

  it("revokes the previous session on create and keeps one active", async () => {
    const first = await service.create(userId, { userAgent: "test", ip: "127.0.0.1" });
    const second = await service.create(userId);
    await expect(service.validate(first.token)).rejects.toMatchObject({ code: "SESSION_REVOKED" });
    await expect(service.validate(second.token)).resolves.toMatchObject({
      user: { id: userId, firstName: "Test", lastName: "User" },
    });
    expect(await activeCount()).toBe(1);
  });

  it("leaves exactly one active session after concurrent creations", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => service.create(userId)));
    expect(await activeCount()).toBe(1);
    const valid = await Promise.allSettled(results.map((r) => service.validate(r.token)));
    expect(valid.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("stores only the hash, never the token", async () => {
    const { token } = await service.create(userId);
    const { rows } = await pool.query("select * from public.sessions where user_id = $1", [userId]);
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it("rejects expired sessions and revokeAllForUser clears the active one", async () => {
    const expired = await service.create(userId, {}, -1000);
    await expect(service.validate(expired.token)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    const live = await service.create(userId);
    await service.revokeAllForUser(userId);
    await expect(service.validate(live.token)).rejects.toMatchObject({ code: "SESSION_REVOKED" });
    expect(await activeCount()).toBe(0);
  });
});
