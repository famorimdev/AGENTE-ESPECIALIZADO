import { describe, expect, it } from "vitest";
import { MAX_TOKEN_LENGTH, parseConfirmAccountToken } from "./confirm-account.dto.js";

describe("parseConfirmAccountToken", () => {
  it("returns the token as is", () => {
    expect(parseConfirmAccountToken({ token: "abc" })).toBe("abc");
  });

  it.each([
    undefined,
    null,
    {},
    { token: 1 },
    { token: "" },
    { token: "x".repeat(MAX_TOKEN_LENGTH + 1) },
  ])("rejects %j as INVALID_TOKEN", (body) => {
    expect(() => parseConfirmAccountToken(body)).toThrowError(
      expect.objectContaining({ response: expect.objectContaining({ code: "INVALID_TOKEN" }) }),
    );
  });
});
