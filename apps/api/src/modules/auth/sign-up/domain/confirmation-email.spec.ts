import { describe, expect, it } from "vitest";
import { buildConfirmationUrl, renderConfirmationEmail } from "./confirmation-email.js";

describe("confirmation email", () => {
  it("builds the link against APP_URL, ignoring trailing slashes", () => {
    expect(buildConfirmationUrl("http://localhost:5173/", "abc_-123")).toBe(
      "http://localhost:5173/auth/confirm-account?token=abc_-123",
    );
  });

  it("renders html and text in en-US with the link and escapes the name", () => {
    const url = buildConfirmationUrl("https://app.test", "tok");
    const { html, text } = renderConfirmationEmail({ firstName: "<b>Ada</b>", url });
    expect(html).toContain('lang="en-US"');
    expect(html).toContain(`href="${url}"`);
    expect(html).not.toContain("<b>Ada</b>");
    expect(text).toContain(url);
    expect(text).toContain("Confirm account");
  });
});
