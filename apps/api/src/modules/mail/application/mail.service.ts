import { Injectable, Logger } from "@nestjs/common";
import { MailSender, type MailMessage } from "../domain/mail.js";

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly sender: MailSender) {}

  /** Throws MailDeliveryError on failure; each flow decides whether to fail or ignore. */
  async send(message: MailMessage): Promise<void> {
    await this.sender.send(message);
    // Never log the body: it may carry one-time tokens.
    this.logger.log(`Email sent: "${message.subject}"`);
  }
}
