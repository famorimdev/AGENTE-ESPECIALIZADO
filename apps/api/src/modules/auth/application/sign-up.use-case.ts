import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../mail/application/mail.service.js";
import type { SignUpInput } from "../domain/sign-up.dto.js";
import { UserRepository, type UserRecord } from "../domain/user.js";
import { PasswordService } from "../domain/password.service.js";
import {
  CONFIRMATION_SUBJECT,
  buildConfirmationUrl,
  renderConfirmationEmail,
} from "./emails/confirmation-email.js";
import { TokenService } from "./token.service.js";

export const SIGN_UP_MESSAGE = "Check your email to confirm your account.";

export const DEFAULT_APP_URL = "http://localhost:5173";

@Injectable()
export class SignUpUseCase {
  private readonly logger = new Logger(SignUpUseCase.name);

  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
  ) {}

  /**
   * Always resolves the same way for new, pending and confirmed emails (no account enumeration).
   * Never creates a session.
   */
  async execute(input: SignUpInput): Promise<void> {
    // Hash first, even for known emails, so response time does not reveal whether the email exists.
    const passwordHash = await this.passwords.hash(input.password);

    const created = await this.users.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      passwordHash,
    });

    if (created) {
      await this.sendConfirmation(created, input.firstName);
      return;
    }

    const existing = await this.users.findByEmail(input.email);
    // Confirmed account: nothing to do. Pending account: re-issue (supersedes the previous token).
    // The stored password and name are never overwritten, so a stranger cannot hijack a pending account.
    if (existing && !existing.emailConfirmedAt) {
      await this.sendConfirmation(existing, input.firstName);
    }
  }

  private async sendConfirmation(user: UserRecord, firstName: string): Promise<void> {
    await this.tokens.invalidateOutstanding(user.id, "email_confirmation");
    const token = await this.tokens.issue(user.id, "email_confirmation");
    const url = buildConfirmationUrl(process.env.APP_URL ?? DEFAULT_APP_URL, token);
    const { html, text } = renderConfirmationEmail({ firstName, url });
    try {
      await this.mail.send({ to: user.email, subject: CONFIRMATION_SUBJECT, html, text });
    } catch (error) {
      // The account stays created; signing up again with the same email re-issues the token.
      // Log only identifiers and the error name: never the token, the link or the password.
      const reason = error instanceof Error ? error.name : "UnknownError";
      this.logger.error(`Failed to send confirmation email (userId=${user.id}, reason=${reason})`);
    }
  }
}
