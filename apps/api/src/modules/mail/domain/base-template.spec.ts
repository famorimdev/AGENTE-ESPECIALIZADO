import { describe, expect, it } from "vitest";
import { renderBaseEmail } from "./base-template.js";

describe("renderBaseEmail", () => {
  it("renders html and text with the action link", () => {
    const { html, text } = renderBaseEmail({
      title: "Confirm your email",
      paragraphs: ["Hello"],
      action: { label: "Confirm", url: "http://localhost:5173/auth/confirm-account?token=abc" },
    });
    expect(html).toContain('lang="en-US"');
    expect(html).toContain("token=abc");
    expect(text).toContain("Confirm: http://localhost:5173/auth/confirm-account?token=abc");
  });

  it("escapes html in dynamic content", () => {
    const { html } = renderBaseEmail({ title: "<b>x</b>", paragraphs: ["<script>"] });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;b&gt;");
  });
});
