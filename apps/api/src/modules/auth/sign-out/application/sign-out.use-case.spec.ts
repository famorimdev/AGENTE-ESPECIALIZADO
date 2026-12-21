import { describe, expect, it, vi } from "vitest";
import { SessionError } from "../../shared/domain/session.js";
import type { SessionManager } from "../../shared/domain/session-manager.js";
import { SignOutUseCase } from "./sign-out.use-case.js";

function setup(validate: SessionManager["validate"]) {
  const revoke = vi.fn(async () => {});
  const sessions = { validate, revoke } as unknown as SessionManager;
  return { revoke, useCase: new SignOutUseCase(sessions) };
}

describe("SignOutUseCase", () => {
  it("revokes the validated session", async () => {
    const { revoke, useCase } = setup(async () => ({
      id: "s1",
      user: { id: "u1", firstName: "A", lastName: "B", email: "a@b.co" },
      expiresAt: new Date(),
    }));
    await useCase.execute("token");
    expect(revoke).toHaveBeenCalledWith("s1");
  });

  it("is idempotent for missing, unknown or revoked sessions", async () => {
    const { revoke, useCase } = setup(async () => {
      throw new SessionError("UNAUTHENTICATED", "Authentication required");
    });
    await expect(useCase.execute(undefined)).resolves.toBeUndefined();
    expect(revoke).not.toHaveBeenCalled();
  });

  it("propagates unexpected failures", async () => {
    const { useCase } = setup(async () => {
      throw new Error("db down");
    });
    await expect(useCase.execute("token")).rejects.toThrow("db down");
  });
});
