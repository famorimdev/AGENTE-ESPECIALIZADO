import { describe, expect, it } from "vitest";
import { CryptoTokenGenerator } from "../infrastructure/crypto-token-generator.js";
import { Sha256TokenHasher } from "../infrastructure/sha256-token-hasher.js";
import { type SessionRecord, SessionError, type SessionUser } from "./session.js";
import { SessionManager } from "./session-manager.js";
import { SessionRepository } from "./session.repository.js";

type Row = SessionRecord & { userId: string; tokenHash: string };

class InMemorySessionRepository extends SessionRepository {
  rows: Row[] = [];
  private seq = 0;

  async replaceActive(input: { userId: string; tokenHash: string; expiresAt: Date }) {
    for (const row of this.rows) {
      if (row.userId === input.userId && !row.revokedAt) row.revokedAt = new Date();
    }
    const id = `s${++this.seq}`;
    this.rows.push({
      id,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      user: { id: input.userId, firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
    });
    return { id };
  }

  async findByTokenHash(tokenHash: string) {
    return this.rows.find((row) => row.tokenHash === tokenHash) ?? null;
  }

  async revoke(sessionId: string, now: Date) {
    const row = this.rows.find((r) => r.id === sessionId);
    if (row && !row.revokedAt) row.revokedAt = now;
  }

  async revokeAllForUser(userId: string, now: Date) {
    for (const row of this.rows) if (row.userId === userId && !row.revokedAt) row.revokedAt = now;
  }
}

const hasher = new Sha256TokenHasher();

function setup() {
  const repository = new InMemorySessionRepository();
  return {
    repository,
    service: new SessionManager(repository, new CryptoTokenGenerator(), hasher),
  };
}

describe("SessionManager", () => {
  it("creates a high-entropy token and stores only its hash", async () => {
    const { repository, service } = setup();
    const { token } = await service.create("u1");
    expect(Buffer.from(token, "base64url").length).toBeGreaterThanOrEqual(32);
    expect(repository.rows[0]!.tokenHash).toBe(hasher.hash(token));
    expect(JSON.stringify(repository.rows)).not.toContain(token);
  });

  it("validates a fresh session and returns the user", async () => {
    const { service } = setup();
    const { token, session } = await service.create("u1");
    const user: SessionUser = {
      id: "u1",
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
    };
    await expect(service.validate(token)).resolves.toMatchObject({ id: session.id, user });
  });

  it("revokes the previous session when a new one is created", async () => {
    const { service } = setup();
    const first = await service.create("u1");
    const second = await service.create("u1");
    await expect(service.validate(first.token)).rejects.toMatchObject({ code: "SESSION_REVOKED" });
    await expect(service.validate(second.token)).resolves.toBeDefined();
  });

  it("does not touch sessions of other users", async () => {
    const { service } = setup();
    const a = await service.create("u1");
    await service.create("u2");
    await expect(service.validate(a.token)).resolves.toBeDefined();
  });

  it("rejects missing and unknown tokens as UNAUTHENTICATED", async () => {
    const { service } = setup();
    await expect(service.validate(undefined)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(service.validate("nope")).rejects.toBeInstanceOf(SessionError);
    await expect(service.validate("nope")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("rejects expired sessions", async () => {
    const { service } = setup();
    const { token } = await service.create("u1", {}, -1000);
    await expect(service.validate(token)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("revoke and revokeAllForUser invalidate sessions", async () => {
    const { service } = setup();
    const a = await service.create("u1");
    await service.revoke(a.session.id);
    await expect(service.validate(a.token)).rejects.toMatchObject({ code: "SESSION_REVOKED" });
    const b = await service.create("u1");
    await service.revokeAllForUser("u1");
    await expect(service.validate(b.token)).rejects.toMatchObject({ code: "SESSION_REVOKED" });
  });
});
