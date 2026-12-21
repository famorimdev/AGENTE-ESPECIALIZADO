import { describe, expect, it, vi } from "vitest";
import type { MailMessage } from "../../../mail/domain/mail.js";
import { EnvAppUrlProvider } from "../../../shared/infrastructure/env-app-url.provider.js";
import { InMemoryBackgroundTasks } from "../../../shared/infrastructure/in-memory-background-tasks.js";
import {
  PasswordResetRepository,
  type ResetCandidate,
} from "../domain/password-reset.repository.js";
import { ForgotPasswordUseCase } from "./forgot-password.use-case.js";

class FakeRepository extends PasswordResetRepository {
  invalidated: string[] = [];
  constructor(private readonly user: ResetCandidate | null) {
    super();
  }
  async findConfirmedUserByEmail(email: string) {
    return this.user && this.user.email === email ? this.user : null;
  }
  async invalidateOpenResetTokens(userId: string) {
    this.invalidated.push(userId);
  }
}

const ada: ResetCandidate = { id: "u1", firstName: "Ada", email: "ada@example.com" };

function setup(user: ResetCandidate | null, send = vi.fn(async (_m: MailMessage) => {})) {
  const repository = new FakeRepository(user);
  const issue = vi.fn(async () => "plain-token");
  const background = new InMemoryBackgroundTasks();
  const useCase = new ForgotPasswordUseCase(
    repository,
    { issue } as never,
    new EnvAppUrlProvider(),
    background,
    { send } as never,
  );
  return { repository, issue, send, useCase, background };
}

describe("ForgotPasswordUseCase", () => {
  it("invalidates old tokens, issues a password_reset token and emails the link", async () => {
    const { repository, issue, send, useCase, background } = setup(ada);
    await useCase.execute("  ADA@Example.com ");
    await background.whenIdle();
    expect(repository.invalidated).toEqual(["u1"]);
    expect(issue).toHaveBeenCalledWith("u1", "password_reset");
    const mail = send.mock.calls[0]![0];
    expect(mail.to).toBe("ada@example.com");
    expect(mail.subject).toBe("Reset your password");
    expect(mail.text).toContain("/auth/reset-password?token=plain-token");
  });

  it("does nothing for unknown or unconfirmed accounts (repository returns null)", async () => {
    const { issue, send, useCase, background } = setup(null);
    await useCase.execute("ghost@example.com");
    await background.whenIdle();
    expect(issue).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("swallows mail failures", async () => {
    const { useCase, background } = setup(
      ada,
      vi.fn(async () => {
        throw new Error("smtp down");
      }),
    );
    await expect(useCase.execute("ada@example.com")).resolves.toBeUndefined();
    await expect(background.whenIdle()).resolves.toBeUndefined();
  });

  it("swallows lookup failures", async () => {
    const repository = new FakeRepository(ada);
    repository.findConfirmedUserByEmail = async () => {
      throw new Error("db down");
    };
    const useCase = new ForgotPasswordUseCase(
      repository,
      {} as never,
      new EnvAppUrlProvider(),
      new InMemoryBackgroundTasks(),
      {} as never,
    );
    await expect(useCase.execute("ada@example.com")).resolves.toBeUndefined();
  });
});
