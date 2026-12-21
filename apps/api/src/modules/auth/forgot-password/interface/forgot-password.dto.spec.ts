import { describe, expect, it } from "vitest";
import { validateForgotPasswordBody } from "./forgot-password.dto.js";

describe("validateForgotPasswordBody", () => {
  it("returns the trimmed email", () => {
    expect(validateForgotPasswordBody({ email: "  Ada@Example.com " })).toBe("Ada@Example.com");
  });

  it.each([undefined, null, {}, { email: 1 }, { email: "   " }, { email: "nope" }])(
    "rejects %j with VALIDATION_ERROR on email",
    (body) => {
      expect(() => validateForgotPasswordBody(body)).toThrowError(
        expect.objectContaining({
          response: expect.objectContaining({
            code: "VALIDATION_ERROR",
            errors: [expect.objectContaining({ field: "email" })],
          }),
        }),
      );
    },
  );
});
