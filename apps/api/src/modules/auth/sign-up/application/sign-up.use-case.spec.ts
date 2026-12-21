import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MailService } from "../../../mail/application/mail.service.js";
import { MailDeliveryError, MailSender, type MailMessage } from "../../../mail/domain/mail.js";
import { EnvAppUrlProvider } from "../../../shared/infrastructure/env-app-url.provider.js";
import type { AuthTokenType } from "../../shared/domain/auth-token.js";
import { AuthTokenManager } from "../../shared/domain/auth-token-manager.js";
import { AuthTokenRepository } from "../../shared/domain/auth-token.repository.js";
import type { PasswordHasher } from "../../shared/domain/password-hasher.js";
import type { NewUser, UserRecord } from "../../shared/domain/user.js";
import { UserRepository } from "../../shared/domain/user.repository.js";
import { CryptoTokenGenerator } from "../../shared/infrastructure/crypto-token-generator.js";
import { EnvTokenTtlResolver } from "../../shared/infrastructure/env-token-ttl-resolver.js";
import { Sha256TokenHasher } from "../../shared/infrastructure/sha256-token-hasher.js";
import { SignUpUseCase } from "./sign-up.use-case.js";

class FakeUsers extends UserRepository {
  rows: (UserRecord & { passwordHash: string })[] = [];
  async create(user: NewUser) {
    if (this.rows.some((r) => r.email === user.email)) return null;
    const row = {
      id: `u${this.rows.length + 1}`,
      email: user.email,
      emailConfirmedAt: null,
      passwordHash: user.passwordHash,
    };
    this.rows.push(row);
    return row;
  }
  async findByEmail(email: string) {
    return this.rows.find((r) => r.email === email) ?? null;
  }
  async findCredentialsByEmail() {
    return null;
  }
  async confirmEmail() {
    return null;
  }
}

class FakeTokens extends AuthTokenRepository {
  rows: { userId: string; type: AuthTokenType; tokenHash: string; usedAt: Date | null }[] = [];
  async insert(i: { userId: string; type: AuthTokenType; tokenHash: string; expiresAt: Date }) {
    this.rows.push({ ...i, usedAt: null });
  }
  async consume() {
    return null;
  }
  async invalidateOutstanding(i: { userId: string; type: AuthTokenType; now: Date }) {
    for (const r of this.rows) if (r.userId === i.userId && !r.usedAt) r.usedAt = i.now;
  }
}

class FakeSender extends MailSender {
  sent: MailMessage[] = [];
  fail = false;
  async send(message: MailMessage) {
    if (this.fail) throw new MailDeliveryError(new Error("smtp down secret-detail"));
    this.sent.push(message);
  }
}

const input = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  password: "abcdefg1",
};

describe("SignUpUseCase", () => {
  let users: FakeUsers;
  let tokens: FakeTokens;
  let sender: FakeSender;
  let useCase: SignUpUseCase;
  const passwords = {
    hash: vi.fn(async (p: string) => `hashed:${p}`),
  } as unknown as PasswordHasher;

  beforeEach(() => {
    process.env.APP_URL = "http://app.test";
    users = new FakeUsers();
    tokens = new FakeTokens();
    sender = new FakeSender();
    useCase = new SignUpUseCase(
      users,
      passwords,
      new AuthTokenManager(
        tokens,
        new CryptoTokenGenerator(),
        new Sha256TokenHasher(),
        new EnvTokenTtlResolver(),
      ),
      new EnvAppUrlProvider(),
      new MailService(sender),
    );
    vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.APP_URL;
  });

  it("creates an unconfirmed user, issues a token and emails the link", async () => {
    await useCase.execute(input);
    expect(users.rows).toHaveLength(1);
    expect(users.rows[0]).toMatchObject({ email: "ada@example.com", emailConfirmedAt: null });
    expect(users.rows[0]!.passwordHash).toBe("hashed:abcdefg1");
    expect(tokens.rows).toHaveLength(1);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]!.to).toBe("ada@example.com");
    expect(sender.sent[0]!.text).toMatch(/http:\/\/app\.test\/auth\/confirm-account\?token=\S+/);
    expect(sender.sent[0]!.html).toContain("/auth/confirm-account?token=");
  });

  it("does nothing for a confirmed email", async () => {
    users.rows.push({
      id: "u1",
      email: input.email,
      emailConfirmedAt: new Date(),
      passwordHash: "x",
    });
    await useCase.execute(input);
    expect(users.rows).toHaveLength(1);
    expect(users.rows[0]!.passwordHash).toBe("x");
    expect(tokens.rows).toHaveLength(0);
    expect(sender.sent).toHaveLength(0);
  });

  it("re-issues the token for an unconfirmed email, invalidating the previous one", async () => {
    await useCase.execute(input);
    await useCase.execute({ ...input, password: "another-pass1" });
    expect(users.rows).toHaveLength(1);
    expect(users.rows[0]!.passwordHash).toBe("hashed:abcdefg1");
    expect(tokens.rows.map((r) => Boolean(r.usedAt))).toEqual([true, false]);
    expect(sender.sent).toHaveLength(2);
  });

  it("keeps the account and logs without secrets when the email fails", async () => {
    sender.fail = true;
    const error = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    await expect(useCase.execute(input)).resolves.toBeUndefined();
    expect(users.rows).toHaveLength(1);
    expect(error).toHaveBeenCalledTimes(1);
    const logged = String(error.mock.calls[0]![0]);
    expect(logged).toContain("userId=u1");
    expect(logged).not.toMatch(/token|abcdefg1|secret-detail|ada@example/);
  });
});
