import { describe, expect, it } from "vitest";
import { parseSignUp } from "./sign-up.dto.js";

const valid = {
  firstName: "  Ada ",
  lastName: "Lovelace",
  email: "  Ada@Example.COM ",
  password: "abcdefg1",
};

describe("parseSignUp", () => {
  it("accepts a valid payload, trimming names and normalizing the email", () => {
    expect(parseSignUp(valid)).toEqual({
      ok: true,
      value: {
        firstName: "Ada",
        lastName: "Lovelace",
        email: "ada@example.com",
        password: "abcdefg1",
      },
    });
  });

  it("rejects missing, blank and non-string fields", () => {
    const result = parseSignUp({ firstName: "   ", lastName: 3, email: null });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.map((e) => e.field)).toEqual([
      "firstName",
      "lastName",
      "email",
      "password",
    ]);
  });

  it("treats a non-object body as empty", () => {
    for (const body of [undefined, null, "x", 1]) expect(parseSignUp(body).ok).toBe(false);
  });

  it("limits names to 80 characters", () => {
    expect(parseSignUp({ ...valid, firstName: "a".repeat(80) }).ok).toBe(true);
    const result = parseSignUp({ ...valid, firstName: "a".repeat(81) });
    expect(result).toMatchObject({ ok: false, errors: [{ field: "firstName" }] });
  });

  it.each(["plain", "a@b", "a b@c.com", "a@b..com", "@c.com"])("rejects email %s", (email) => {
    expect(parseSignUp({ ...valid, email })).toMatchObject({
      ok: false,
      errors: [{ field: "email" }],
    });
  });

  it.each([
    ["short1", "at least 8"],
    ["abcdefgh", "number"],
    ["12345678", "letter"],
    ["a1".repeat(37), "at most 72"],
  ])("applies the password policy to %s", (password, fragment) => {
    const result = parseSignUp({ ...valid, password });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.every((e) => e.field === "password")).toBe(true);
    expect(result.errors.map((e) => e.message).join(" ")).toContain(fragment);
  });

  it("never echoes the password in the errors", () => {
    const result = parseSignUp({ ...valid, password: "short" });
    expect(JSON.stringify(result)).not.toContain("short");
  });
});
