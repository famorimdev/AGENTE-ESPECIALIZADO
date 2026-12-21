import { describe, expect, it } from "vitest";
import { buildPasswordResetEmail, buildResetUrl } from "./password-reset-email.js";

describe("password reset email", () => {
  it("builds the link to /auth/reset-password with the token", () => {
    expect(buildResetUrl("http://localhost:5173/", "abc_-123")).toBe(
      "http://localhost:5173/auth/reset-password?token=abc_-123",
    );
  });

  it("has html and text versions with the link and only the first name", () => {
    const resetUrl = buildResetUrl("http://localhost:5173", "tok");
    const mail = buildPasswordResetEmail({ to: "ada@example.com", firstName: "Ada", resetUrl });
    expect(mail.subject).toBe("Reset your password");
    expect(mail.to).toBe("ada@example.com");
    expect(mail.html).toContain(resetUrl);
    expect(mail.text).toContain(resetUrl);
    expect(mail.text).toContain("Hi Ada,");
  });
});
