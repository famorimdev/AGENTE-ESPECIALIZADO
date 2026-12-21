import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuthTokenManager } from "../domain/auth-token-manager.js";
import { CryptoTokenGenerator } from "./crypto-token-generator.js";
import { EnvTokenTtlResolver } from "./env-token-ttl-resolver.js";
import { Sha256TokenHasher } from "./sha256-token-hasher.js";
import { InvalidAuthTokenError } from "../domain/auth-token.js";
import { createDatabasePool } from "../../../shared/infrastructure/database.module.js";
import { PgAuthTokenRepository } from "./pg-auth-token.repository.js";

// Requires local infra with migrations applied (`npm run infra:up && npm run db:migrate`).
describe("AuthTokenManager + PgAuthTokenRepository (integration)", () => {
  const pool = createDatabasePool();
  const hasher = new Sha256TokenHasher();
  const service = new AuthTokenManager(
    new PgAuthTokenRepository(pool),
    new CryptoTokenGenerator(),
    hasher,
    new EnvTokenTtlResolver(),
  );
  let userId: string;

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

  it("persists only the hash, never the plain token", async () => {
    const token = await service.issue(userId, "email_confirmation");
    const { rows } = await pool.query("select * from public.auth_tokens where token_hash = $1", [
      hasher.hash(token),
    ]);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it("consumes once and rejects reuse and wrong type", async () => {
    const token = await service.issue(userId, "password_reset");
    await expect(service.consume(token, "email_confirmation")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
    await expect(service.consume(token, "password_reset")).resolves.toMatchObject({ userId });
    await expect(service.consume(token, "password_reset")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
  });

  it("rejects expired tokens", async () => {
    const token = await service.issue(userId, "password_reset", -1000);
    await expect(service.consume(token, "password_reset")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
  });

  it("succeeds only once when consumed concurrently", async () => {
    const token = await service.issue(userId, "password_reset");
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => service.consume(token, "password_reset")),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(9);
  });

  it("enforces a single active session per user at the database level", async () => {
    const insert = () =>
      pool.query(
        "insert into public.sessions (user_id, token_hash, expires_at) values ($1, $2, now() + interval '1 day')",
        [userId, randomUUID()],
      );
    await insert();
    await expect(insert()).rejects.toThrow(/sessions_one_active_per_user/);
    await pool.query("update public.sessions set revoked_at = now() where user_id = $1", [userId]);
    await expect(insert()).resolves.toBeDefined();
  });
});
