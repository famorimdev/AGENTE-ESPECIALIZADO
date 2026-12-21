import { describe, expect, it, vi } from "vitest";
import { InvalidAuthTokenError } from "../../shared/domain/auth-token.js";
import type { AuthTokenManager } from "../../shared/domain/auth-token-manager.js";
import type { SessionManager } from "../../shared/domain/session-manager.js";
import type { UserRepository } from "../../shared/domain/user.repository.js";
import { ConfirmAccountUseCase } from "./confirm-account.use-case.js";

const user = { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const created = { token: "session-token", session: { id: "s1", expiresAt: new Date() } };

function setup(overrides: { consume?: () => Promise<unknown>; confirmEmail?: () => unknown } = {}) {
  const tokens = {
    consume: vi.fn(
      overrides.consume ?? (async () => ({ id: "t1", userId: "u1", type: "email_confirmation" })),
    ),
  };
  const users = { confirmEmail: vi.fn(overrides.confirmEmail ?? (async () => user)) };
  const sessions = { create: vi.fn(async () => created) };
  const useCase = new ConfirmAccountUseCase(
    tokens as unknown as AuthTokenManager,
    users as unknown as UserRepository,
    sessions as unknown as SessionManager,
  );
  return { useCase, tokens, users, sessions };
}

describe("ConfirmAccountUseCase", () => {
  it("consumes the email_confirmation token, confirms the email and creates the session", async () => {
    const { useCase, tokens, users, sessions } = setup();
    const meta = { userAgent: "ua", ip: "1.1.1.1" };
    const result = await useCase.execute("tok", meta);
    expect(tokens.consume).toHaveBeenCalledWith("tok", "email_confirmation");
    expect(users.confirmEmail).toHaveBeenCalledWith("u1", expect.any(Date));
    expect(sessions.create).toHaveBeenCalledWith("u1", meta);
    expect(result).toEqual({ user, session: created });
  });

  it("does not confirm or create a session when the token is invalid", async () => {
    const { useCase, users, sessions } = setup({
      consume: async () => {
        throw new InvalidAuthTokenError();
      },
    });
    await expect(useCase.execute("bad", {})).rejects.toBeInstanceOf(InvalidAuthTokenError);
    expect(users.confirmEmail).not.toHaveBeenCalled();
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it("treats a vanished user as an invalid token", async () => {
    const { useCase, sessions } = setup({ confirmEmail: async () => null });
    await expect(useCase.execute("tok", {})).rejects.toBeInstanceOf(InvalidAuthTokenError);
    expect(sessions.create).not.toHaveBeenCalled();
  });
});
