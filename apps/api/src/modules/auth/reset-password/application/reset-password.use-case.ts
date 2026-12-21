import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../../mail/application/mail.service.js";
import { AppUrlProvider } from "../../../shared/domain/app-url.provider.js";
import { PasswordHasher } from "../../shared/domain/password-hasher.js";
import { TokenHasher } from "../../shared/domain/token-hasher.js";
import { InvalidResetTokenError } from "../domain/invalid-reset-token.error.js";
import { PasswordChangeRepository } from "../domain/password-change.repository.js";
import {
  buildForgotPasswordUrl,
  buildPasswordChangedEmail,
} from "../domain/password-changed-email.js";

export type ResetPasswordInput = { token: string; password: string };

@Injectable()
export class ResetPasswordUseCase {
  private readonly logger = new Logger(ResetPasswordUseCase.name);

  constructor(
    private readonly repository: PasswordChangeRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokenHasher: TokenHasher,
    private readonly appUrl: AppUrlProvider,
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
      tokenHash: this.tokenHasher.hash(input.token),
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
          forgotPasswordUrl: buildForgotPasswordUrl(this.appUrl.get()),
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
