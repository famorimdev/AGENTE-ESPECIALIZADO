import { describe, expect, it } from "vitest";
import { resolveTokenTtlMs } from "./env-token-ttl-resolver.js";

describe("resolveTokenTtlMs", () => {
  it("defaults to 24h for confirmation and 1h for reset", () => {
    expect(resolveTokenTtlMs("email_confirmation", {})).toBe(24 * 3600_000);
    expect(resolveTokenTtlMs("password_reset", {})).toBe(3600_000);
  });

  it("accepts env overrides in seconds and ignores invalid values", () => {
    expect(resolveTokenTtlMs("password_reset", { AUTH_PASSWORD_RESET_TTL_SECONDS: "120" })).toBe(
      120_000,
    );
    expect(resolveTokenTtlMs("password_reset", { AUTH_PASSWORD_RESET_TTL_SECONDS: "abc" })).toBe(
      3600_000,
    );
  });
});
