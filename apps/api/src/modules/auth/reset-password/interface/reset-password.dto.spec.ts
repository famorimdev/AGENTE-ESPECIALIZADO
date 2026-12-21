import { describe, expect, it } from "vitest";
import { parseResetPassword } from "./reset-password.dto.js";

const valid = { token: "tok", password: "abcdefg1", passwordConfirmation: "abcdefg1" };

describe("parseResetPassword", () => {
  it("accepts a valid payload", () => {
    expect(parseResetPassword(valid)).toEqual({
      ok: true,
      value: { token: "tok", password: "abcdefg1" },
    });
  });

  it("flags a confirmation mismatch on passwordConfirmation", () => {
    const result = parseResetPassword({ ...valid, passwordConfirmation: "other123" });
    expect(result).toMatchObject({
      ok: false,
      reason: "VALIDATION_ERROR",
      errors: [{ field: "passwordConfirmation", message: "Passwords do not match." }],
    });
  });

  it("applies the password policy", () => {
    const result = parseResetPassword({
      ...valid,
      password: "short",
      passwordConfirmation: "short",
    });
    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === "VALIDATION_ERROR") {
      expect(result.errors.map((e) => e.field)).toEqual(["password", "password"]);
    }
  });

  it("requires the confirmation", () => {
    const result = parseResetPassword({ token: "tok", password: "abcdefg1" });
    expect(result).toMatchObject({ ok: false, reason: "VALIDATION_ERROR" });
  });

  it("reports a missing token as INVALID_TOKEN, after field validation", () => {
    expect(parseResetPassword({ ...valid, token: undefined })).toEqual({
      ok: false,
      reason: "INVALID_TOKEN",
    });
    expect(parseResetPassword({ ...valid, token: "  " })).toEqual({
      ok: false,
      reason: "INVALID_TOKEN",
    });
    expect(parseResetPassword(null)).toMatchObject({ ok: false, reason: "VALIDATION_ERROR" });
  });

  it("never echoes the password in errors", () => {
    const result = parseResetPassword({
      token: "t",
      password: "secret",
      passwordConfirmation: "x",
    });
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});
