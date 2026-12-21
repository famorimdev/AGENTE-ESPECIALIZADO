import { describe, expect, it } from "vitest";
import { buildForgotPasswordLink, buildNewSignInEmail } from "./new-sign-in-email.js";

const base = {
  to: "ada@example.com",
  firstName: "Ada",
  signedInAt: new Date("2026-12-21T10:30:45Z"),
  ip: "203.0.113.7",
  userAgent: "Mozilla/5.0 <test>",
  forgotPasswordUrl: "http://app.test/auth/forgot-password",
};

describe("buildNewSignInEmail", () => {
  it("builds an en-US message with UTC time, IP, user agent and the reset link", () => {
    const message = buildNewSignInEmail(base);
    expect(message.subject).toBe("New sign-in to your account");
    expect(message.to).toBe("ada@example.com");
    expect(message.text).toContain("2026-12-21 10:30 UTC");
    expect(message.text).toContain("203.0.113.7");
    expect(message.text).toContain("Mozilla/5.0 <test>");
    expect(message.text).toContain("previous sessions were signed out");
    expect(message.text).toContain("http://app.test/auth/forgot-password");
    expect(message.html).toContain('lang="en-US"');
    expect(message.html).toContain("Mozilla/5.0 &lt;test&gt;");
  });

  it("falls back to unknown when IP or user agent are missing", () => {
    const message = buildNewSignInEmail({ ...base, ip: null, userAgent: null });
    expect(message.text).toContain("IP address: unknown");
    expect(message.text).toContain("Device: unknown");
  });

  it("builds the forgot-password link without double slashes", () => {
    expect(buildForgotPasswordLink("http://app.test/")).toBe(
      "http://app.test/auth/forgot-password",
    );
  });
});
