import { describe, expect, it } from "vitest";
import { isValidPassword, validatePassword } from "./password-policy.js";

describe("password policy", () => {
  it("accepts a password with letters and numbers within limits", () => {
    expect(validatePassword("abcdefg1")).toEqual([]);
    expect(isValidPassword("a".repeat(71) + "1")).toBe(true);
  });

  it("rejects passwords shorter than 8 characters", () => {
    expect(validatePassword("abc123")).toContain("TOO_SHORT");
  });

  it("rejects passwords longer than 72 characters", () => {
    expect(validatePassword("a".repeat(72) + "1")).toContain("TOO_LONG");
  });

  it("rejects passwords over 72 bytes even if under 72 characters", () => {
    expect(validatePassword("é".repeat(40) + "1")).toContain("TOO_LONG");
  });

  it("requires a letter", () => {
    expect(validatePassword("12345678")).toEqual(["MISSING_LETTER"]);
  });

  it("requires a number", () => {
    expect(validatePassword("abcdefgh")).toEqual(["MISSING_NUMBER"]);
  });
});
