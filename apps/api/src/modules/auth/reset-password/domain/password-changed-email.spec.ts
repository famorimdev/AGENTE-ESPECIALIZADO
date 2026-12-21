import { describe, expect, it } from "vitest";
import { buildForgotPasswordUrl, buildPasswordChangedEmail } from "./password-changed-email.js";

describe("buildPasswordChangedEmail", () => {
  it("states the UTC time, links to forgot-password and uses only the first name", () => {
    const mail = buildPasswordChangedEmail({
      to: "ada@example.com",
      firstName: "Ada",
      changedAt: new Date("2026-12-21T10:05:30.000Z"),
      forgotPasswordUrl: buildForgotPasswordUrl("http://localhost:5173/"),
    });
    expect(mail.subject).toBe("Your password was changed");
    expect(mail.text).toContain("Hi Ada,");
    expect(mail.text).toContain("2026-12-21 10:05 UTC");
    expect(mail.text).toContain("http://localhost:5173/auth/forgot-password");
    expect(mail.html).toContain('lang="en-US"');
  });
});
