import { describe, expect, it, vi } from "vitest";
import { MailDeliveryError, MailSender } from "../domain/mail.js";
import { MailService } from "./mail.service.js";

class FakeSender extends MailSender {
  send = vi.fn(async () => {});
}

describe("MailService", () => {
  const message = { to: "a@b.com", subject: "Hi", html: "<p>x</p>", text: "x" };

  it("delegates to the sender", async () => {
    const sender = new FakeSender();
    await new MailService(sender).send(message);
    expect(sender.send).toHaveBeenCalledWith(message);
  });

  it("propagates a typed error when delivery fails", async () => {
    const sender = new FakeSender();
    sender.send.mockRejectedValue(new MailDeliveryError(new Error("down")));
    await expect(new MailService(sender).send(message)).rejects.toBeInstanceOf(MailDeliveryError);
  });
});
