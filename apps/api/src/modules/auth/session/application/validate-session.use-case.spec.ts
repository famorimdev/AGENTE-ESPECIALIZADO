import { describe, expect, it } from "vitest";
import { SessionError } from "../../shared/domain/session.js";
import type { SessionManager } from "../../shared/domain/session-manager.js";
import { ValidateSessionUseCase } from "./validate-session.use-case.js";

describe("ValidateSessionUseCase", () => {
  const active = {
    id: "s1",
    user: { id: "u1", firstName: "A", lastName: "B", email: "a@b.co" },
    expiresAt: new Date(),
  };

  it("returns the active session", async () => {
    const sessions = { validate: async () => active } as unknown as SessionManager;
    await expect(new ValidateSessionUseCase(sessions).execute("t")).resolves.toBe(active);
  });

  it("propagates SessionError", async () => {
    const sessions = {
      validate: async () => {
        throw new SessionError("SESSION_REVOKED", "Session is no longer valid");
      },
    } as unknown as SessionManager;
    await expect(new ValidateSessionUseCase(sessions).execute("t")).rejects.toMatchObject({
      code: "SESSION_REVOKED",
    });
  });
});
