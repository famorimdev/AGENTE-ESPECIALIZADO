export type MailMessage = { to: string; subject: string; html: string; text: string };

export class MailDeliveryError extends Error {
  readonly code = "MAIL_DELIVERY_FAILED";
  constructor(cause: unknown) {
    super("Failed to deliver email", { cause });
    this.name = "MailDeliveryError";
  }
}

/** Port: callers depend on this, so the provider can change without touching them. */
export abstract class MailSender {
  abstract send(message: MailMessage): Promise<void>;
}
