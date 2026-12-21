import { describe, expect, it } from "vitest";
import { parseSignIn } from "./sign-in.dto.js";

describe("parseSignIn", () => {
  it("normalizes the email and keeps the password untouched", () => {
    expect(parseSignIn({ email: "  Ada@Example.COM ", password: " pass " })).toEqual({
      ok: true,
      value: { email: "ada@example.com", password: " pass " },
    });
  });

  it("reports missing fields", () => {
    expect(parseSignIn({})).toEqual({
      ok: false,
      errors: [
        { field: "email", message: "Email is required." },
        { field: "password", message: "Password is required." },
      ],
    });
    expect(parseSignIn(null).ok).toBe(false);
    expect(parseSignIn({ email: 1, password: 2 }).ok).toBe(false);
  });

  it("rejects malformed emails", () => {
    expect(parseSignIn({ email: "nope", password: "x" })).toEqual({
      ok: false,
      errors: [{ field: "email", message: "Enter a valid email address." }],
    });
  });

  it("does not apply the password policy (long passwords reach the use case)", () => {
    expect(parseSignIn({ email: "a@b.co", password: "x".repeat(200) }).ok).toBe(true);
  });
});
