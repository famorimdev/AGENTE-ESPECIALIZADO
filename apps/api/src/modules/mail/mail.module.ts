import { Module } from "@nestjs/common";
import { MailService } from "./application/mail.service.js";
import { MailSender } from "./domain/mail.js";
import { SmtpMailSender } from "./infrastructure/smtp-mail.sender.js";

@Module({
  providers: [MailService, { provide: MailSender, useFactory: () => new SmtpMailSender() }],
  exports: [MailService],
})
export class MailModule {}
