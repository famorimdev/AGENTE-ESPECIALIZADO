import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MailDeliveryError } from "../domain/mail.js";
import { SmtpMailSender, smtpConfigFromEnv } from "./smtp-mail.sender.js";

// Requires local infra (`npm run infra:up`): Supabase mail testing server (SMTP 54325, HTTP 54324).
const MAIL_API = process.env.MAIL_API_URL ?? "http://127.0.0.1:54324";

describe("SmtpMailSender (integration)", () => {
  it("delivers the email to the local mail server", async () => {
    const to = `${randomUUID()}@example.com`;
    await new SmtpMailSender().send({
      to,
      subject: "Integration test",
      html: "<p>Hello</p>",
      text: "Hello",
    });

    const response = await fetch(
      `${MAIL_API}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const body = (await response.json()) as { messages: { Subject: string }[] };
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0]!.Subject).toBe("Integration test");
  });

  it("throws a typed error when SMTP is unavailable", async () => {
    const sender = new SmtpMailSender({ ...smtpConfigFromEnv(), host: "127.0.0.1", port: 1 });
    await expect(
      sender.send({ to: "a@b.com", subject: "x", html: "x", text: "x" }),
    ).rejects.toBeInstanceOf(MailDeliveryError);
  });
});
