import { beforeEach, describe, expect, it, vi } from "vitest";
import { CryptoTokenGenerator } from "../infrastructure/crypto-token-generator.js";
import { EnvTokenTtlResolver } from "../infrastructure/env-token-ttl-resolver.js";
import { Sha256TokenHasher } from "../infrastructure/sha256-token-hasher.js";
import { type AuthTokenType, type ConsumedAuthToken, InvalidAuthTokenError } from "./auth-token.js";
import { AuthTokenManager } from "./auth-token-manager.js";
import { AuthTokenRepository } from "./auth-token.repository.js";

type Row = {
  id: string;
  userId: string;
  type: AuthTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
};

class InMemoryRepository extends AuthTokenRepository {
  rows: Row[] = [];

  async insert(input: { userId: string; type: AuthTokenType; tokenHash: string; expiresAt: Date }) {
    this.rows.push({ id: `id-${this.rows.length}`, usedAt: null, ...input });
  }

  async consume(input: { tokenHash: string; type: AuthTokenType; now: Date }) {
    const row = this.rows.find(
      (r) =>
        r.tokenHash === input.tokenHash &&
        r.type === input.type &&
        !r.usedAt &&
        r.expiresAt > input.now,
    );
    if (!row) return null;
    row.usedAt = input.now;
    return { id: row.id, userId: row.userId, type: row.type } satisfies ConsumedAuthToken;
  }

  async invalidateOutstanding(input: { userId: string; type: AuthTokenType; now: Date }) {
    for (const row of this.rows) {
      if (row.userId === input.userId && row.type === input.type && !row.usedAt) {
        row.usedAt = input.now;
      }
    }
  }
}

describe("AuthTokenManager", () => {
  let repository: InMemoryRepository;
  let service: AuthTokenManager;
  const hasher = new Sha256TokenHasher();

  beforeEach(() => {
    repository = new InMemoryRepository();
    service = new AuthTokenManager(
      repository,
      new CryptoTokenGenerator(),
      hasher,
      new EnvTokenTtlResolver(),
    );
  });

  it("issues a base64url token with at least 32 random bytes and stores only its hash", async () => {
    const token = await service.issue("user-1", "email_confirmation");
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(token, "base64url").length).toBeGreaterThanOrEqual(32);
    expect(repository.rows[0]!.tokenHash).toBe(hasher.hash(token));
    expect(JSON.stringify(repository.rows)).not.toContain(token);
  });

  it("issues a different token each time", async () => {
    expect(await service.issue("u", "password_reset")).not.toBe(
      await service.issue("u", "password_reset"),
    );
  });

  it("applies default TTLs (24h confirmation, 1h reset) and honors an explicit ttl", async () => {
    const before = Date.now();
    await service.issue("u", "email_confirmation");
    await service.issue("u", "password_reset");
    await service.issue("u", "password_reset", 5_000);
    const [confirmation, reset, custom] = repository.rows.map(
      (r) => r.expiresAt.getTime() - before,
    );
    expect(confirmation).toBeGreaterThanOrEqual(24 * 3600_000);
    expect(reset).toBeGreaterThanOrEqual(3600_000);
    expect(reset).toBeLessThan(2 * 3600_000);
    expect(custom).toBeLessThan(10_000);
  });

  it("consumes a valid token once", async () => {
    const token = await service.issue("user-1", "password_reset");
    await expect(service.consume(token, "password_reset")).resolves.toMatchObject({
      userId: "user-1",
      type: "password_reset",
    });
    await expect(service.consume(token, "password_reset")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
  });

  it("rejects unknown tokens", async () => {
    await expect(service.consume("nope", "password_reset")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
  });

  it("rejects tokens of a different type and keeps them usable for the right type", async () => {
    const token = await service.issue("user-1", "password_reset");
    await expect(service.consume(token, "email_confirmation")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
    await expect(service.consume(token, "password_reset")).resolves.toBeDefined();
  });

  it("invalidateOutstanding burns unused tokens of that user and type only", async () => {
    const old = await service.issue("user-1", "email_confirmation");
    const other = await service.issue("user-1", "password_reset");
    await service.invalidateOutstanding("user-1", "email_confirmation");
    await expect(service.consume(old, "email_confirmation")).rejects.toBeInstanceOf(
      InvalidAuthTokenError,
    );
    await expect(service.consume(other, "password_reset")).resolves.toBeDefined();
  });

  it("rejects expired tokens", async () => {
    const token = await service.issue("user-1", "password_reset", 1000);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 2000);
    try {
      await expect(service.consume(token, "password_reset")).rejects.toBeInstanceOf(
        InvalidAuthTokenError,
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
