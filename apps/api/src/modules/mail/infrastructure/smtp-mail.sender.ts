import { Injectable } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";
import { MailDeliveryError, type MailMessage, MailSender } from "../domain/mail.js";

export type SmtpConfig = { from: string; host: string; port: number };

/** Local default: Supabase CLI mail testing server (SMTP exposed on 54325, see supabase/config.jsonc). */
export function smtpConfigFromEnv(env: NodeJS.ProcessEnv = process.env): SmtpConfig {
  return {
    from: env.MAIL_FROM ?? "Agenteia <no-reply@agenteia.local>",
    host: env.MAIL_SMTP_HOST ?? "127.0.0.1",
    port: Number(env.MAIL_SMTP_PORT ?? 54325),
  };
}

@Injectable()
export class SmtpMailSender extends MailSender {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: SmtpConfig = smtpConfigFromEnv()) {
    super();
    this.from = config.from;
    this.transport = createTransport({
      host: config.host,
      port: config.port,
      secure: false,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    try {
      await this.transport.sendMail({ from: this.from, ...message });
    } catch (error) {
      throw new MailDeliveryError(error);
    }
  }
}
