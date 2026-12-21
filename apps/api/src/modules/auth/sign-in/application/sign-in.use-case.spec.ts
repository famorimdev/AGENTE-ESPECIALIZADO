import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MailService } from "../../../mail/application/mail.service.js";
import { MailDeliveryError, MailSender, type MailMessage } from "../../../mail/domain/mail.js";
import { EnvAppUrlProvider } from "../../../shared/infrastructure/env-app-url.provider.js";
import type { PasswordHasher } from "../../shared/domain/password-hasher.js";
import type { SessionManager } from "../../shared/domain/session-manager.js";
import type { NewUser, UserCredentials } from "../../shared/domain/user.js";
import { UserRepository } from "../../shared/domain/user.repository.js";
import { EmailNotConfirmedError, InvalidCredentialsError } from "../domain/sign-in.errors.js";
import { SignInUseCase } from "./sign-in.use-case.js";

class FakeUsers extends UserRepository {
  account: UserCredentials | null = null;
  async create(_user: NewUser) {
    return null;
  }
  async findByEmail() {
    return null;
  }
  async findCredentialsByEmail(email: string) {
    return this.account && this.account.email === email ? this.account : null;
  }
  async confirmEmail() {
    return null;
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

const account: UserCredentials = {
  id: "u1",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
  passwordHash: "hash-of-correct-password",
  emailConfirmedAt: new Date("2026-01-01T00:00:00Z"),
};
const meta = { userAgent: "UA/1.0", ip: "203.0.113.7" };
const created = { token: "session-token", session: { id: "s1", expiresAt: new Date() } };

describe("SignInUseCase", () => {
  let users: FakeUsers;
  let sender: FakeSender;
  let useCase: SignInUseCase;
  let sessions: { create: ReturnType<typeof vi.fn> };
  let passwords: { compare: ReturnType<typeof vi.fn>; hash: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    process.env.APP_URL = "http://app.test";
    users = new FakeUsers();
    users.account = account;
    sender = new FakeSender();
    sessions = { create: vi.fn(async () => created) };
    passwords = {
      compare: vi.fn(async (password: string, hash: string) => {
        return hash === account.passwordHash && password === "correct-horse-1";
      }),
      hash: vi.fn(async () => "dummy-hash"),
    };
    useCase = new SignInUseCase(
      users,
      passwords as unknown as PasswordHasher,
      sessions as unknown as SessionManager,
      new EnvAppUrlProvider(),
      new MailService(sender),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.APP_URL;
  });

  it("creates the session and sends the new sign-in email on success", async () => {
    const result = await useCase.execute(
      { email: "ada@example.com", password: "correct-horse-1" },
      meta,
    );
    expect(result).toEqual({
      user: { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
      session: created,
    });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(sessions.create).toHaveBeenCalledWith("u1", meta);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0]).toMatchObject({
      to: "ada@example.com",
      subject: "New sign-in to your account",
    });
    expect(sender.sent[0]!.text).toContain("203.0.113.7");
    expect(sender.sent[0]!.text).toContain("UA/1.0");
    expect(sender.sent[0]!.text).toContain("http://app.test/auth/forgot-password");
  });

  it("rejects a wrong password without session or email", async () => {
    await expect(
      useCase.execute({ email: "ada@example.com", password: "wrong-password-1" }, meta),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(sessions.create).not.toHaveBeenCalled();
    expect(sender.sent).toHaveLength(0);
  });

  it("compares against a dummy hash when the email is unknown (same error)", async () => {
    await expect(
      useCase.execute({ email: "nobody@example.com", password: "correct-horse-1" }, meta),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(passwords.hash).toHaveBeenCalledTimes(1);
    expect(passwords.compare).toHaveBeenCalledWith("correct-horse-1", "dummy-hash");
    // The dummy hash is created once and reused.
    await expect(
      useCase.execute({ email: "nobody@example.com", password: "x" }, meta),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(passwords.hash).toHaveBeenCalledTimes(1);
  });

  it("treats passwords above 72 bytes as invalid credentials", async () => {
    passwords.compare.mockResolvedValue(true);
    await expect(
      useCase.execute({ email: "ada@example.com", password: "a".repeat(73) }, meta),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(passwords.compare).toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("returns EmailNotConfirmedError only with the correct password, and no session", async () => {
    users.account = { ...account, emailConfirmedAt: null };
    await expect(
      useCase.execute({ email: "ada@example.com", password: "correct-horse-1" }, meta),
    ).rejects.toBeInstanceOf(EmailNotConfirmedError);
    await expect(
      useCase.execute({ email: "ada@example.com", password: "wrong-password-1" }, meta),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(sessions.create).not.toHaveBeenCalled();
    expect(sender.sent).toHaveLength(0);
  });

  it("does not send the email when the session cannot be created", async () => {
    sessions.create.mockRejectedValue(new Error("db down"));
    await expect(
      useCase.execute({ email: "ada@example.com", password: "correct-horse-1" }, meta),
    ).rejects.toThrow("db down");
    expect(sender.sent).toHaveLength(0);
  });

  it("still signs in when the email fails, logging without secrets", async () => {
    sender.fail = true;
    const error = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const result = await useCase.execute(
      { email: "ada@example.com", password: "correct-horse-1" },
      meta,
    );
    expect(result.session).toBe(created);
    expect(error).toHaveBeenCalledTimes(1);
    const logged = String(error.mock.calls[0]![0]);
    expect(logged).toContain("userId=u1");
    expect(logged).not.toContain("secret-detail");
    expect(logged).not.toContain("correct-horse-1");
  });
});
