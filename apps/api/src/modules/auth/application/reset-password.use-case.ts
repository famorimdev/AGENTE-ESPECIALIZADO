import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../mail/application/mail.service.js";
import { PasswordChangeRepository } from "../domain/password-change.repository.js";
import {
  buildForgotPasswordUrl,
  buildPasswordChangedEmail,
} from "../domain/password-changed-email.js";
import { PasswordService } from "../domain/password.service.js";
import type { ResetPasswordInput } from "../domain/reset-password.dto.js";
import { hashToken } from "./token.service.js";

const DEFAULT_APP_URL = "http://localhost:5173";

export class InvalidResetTokenError extends Error {
  readonly code = "INVALID_TOKEN";
  constructor() {
    // Never reveals why: unknown, expired, used, mistyped or unconfirmed account.
    super("This link is invalid or has expired.");
    this.name = "InvalidResetTokenError";
  }
}

@Injectable()
export class ResetPasswordUseCase {
  private readonly logger = new Logger(ResetPasswordUseCase.name);

  constructor(
    private readonly repository: PasswordChangeRepository,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
  ) {}

  /**
   * Hashes first (outside the transaction), then changes password, burns the token and revokes
   * all sessions atomically. Does not create a session. The notification email is best effort.
   */
  async execute(input: ResetPasswordInput): Promise<void> {
    const passwordHash = await this.passwords.hash(input.password);
    const now = new Date();
    const result = await this.repository.resetPassword({
      tokenHash: hashToken(input.token),
      passwordHash,
      now,
    });
    if (!result) throw new InvalidResetTokenError();

    try {
      await this.mail.send(
        buildPasswordChangedEmail({
          to: result.email,
          firstName: result.firstName,
          changedAt: now,
          forgotPasswordUrl: buildForgotPasswordUrl(process.env.APP_URL ?? DEFAULT_APP_URL),
        }),
      );
    } catch (error) {
      this.logger.error(
        "Password-changed email failed",
        error instanceof Error ? error.stack : error,
      );
    }
  }
}
