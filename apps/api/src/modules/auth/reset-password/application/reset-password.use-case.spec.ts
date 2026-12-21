import { describe, expect, it, vi } from "vitest";
import type { MailMessage } from "../../../mail/domain/mail.js";
import { PasswordChangeRepository } from "../domain/password-change.repository.js";
import { EnvAppUrlProvider } from "../../../shared/infrastructure/env-app-url.provider.js";
import { Sha256TokenHasher } from "../../shared/infrastructure/sha256-token-hasher.js";
import { InvalidResetTokenError } from "../domain/invalid-reset-token.error.js";
import { ResetPasswordUseCase } from "./reset-password.use-case.js";

const tokenHasher = new Sha256TokenHasher();

class FakeRepository extends PasswordChangeRepository {
  calls: { tokenHash: string; passwordHash: string }[] = [];
  constructor(
    private readonly result: { userId: string; firstName: string; email: string } | null,
  ) {
    super();
  }
  async resetPassword(input: { tokenHash: string; passwordHash: string; now: Date }) {
    this.calls.push(input);
    return this.result;
  }
}

const ada = { userId: "u1", firstName: "Ada", email: "ada@example.com" };

function setup(result: typeof ada | null, send = vi.fn(async (_m: MailMessage) => {})) {
  const repository = new FakeRepository(result);
  const hash = vi.fn(async (p: string) => `hashed:${p}`);
  const useCase = new ResetPasswordUseCase(
    repository,
    { hash } as never,
    tokenHasher,
    new EnvAppUrlProvider(),
    { send } as never,
  );
  return { repository, hash, send, useCase };
}

describe("ResetPasswordUseCase", () => {
  it("hashes the password, resets by token hash and emails the confirmation", async () => {
    const { repository, send, useCase } = setup(ada);
    await useCase.execute({ token: "plain", password: "abcdefg1" });
    expect(repository.calls[0]).toMatchObject({
      tokenHash: tokenHasher.hash("plain"),
      passwordHash: "hashed:abcdefg1",
    });
    expect(send.mock.calls[0]![0]).toMatchObject({
      to: "ada@example.com",
      subject: "Your password was changed",
    });
  });

  it("throws InvalidResetTokenError and sends nothing when the token is not valid", async () => {
    const { send, useCase } = setup(null);
    await expect(useCase.execute({ token: "bad", password: "abcdefg1" })).rejects.toBeInstanceOf(
      InvalidResetTokenError,
    );
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps the change when the email fails", async () => {
    const { useCase } = setup(
      ada,
      vi.fn(async () => {
        throw new Error("smtp down");
      }),
    );
    await expect(
      useCase.execute({ token: "plain", password: "abcdefg1" }),
    ).resolves.toBeUndefined();
  });
});
