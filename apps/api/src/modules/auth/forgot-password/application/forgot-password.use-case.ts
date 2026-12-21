import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../../mail/application/mail.service.js";
import { AppUrlProvider } from "../../../shared/domain/app-url.provider.js";
import { BackgroundTasks } from "../../../shared/domain/background-tasks.js";
import { normalizeEmail } from "../../../shared/domain/normalize-email.js";
import { AuthTokenManager } from "../../shared/domain/auth-token-manager.js";
import { PasswordResetRepository } from "../domain/password-reset.repository.js";
import { buildPasswordResetEmail, buildResetUrl } from "../domain/password-reset-email.js";

@Injectable()
export class ForgotPasswordUseCase {
  private readonly logger = new Logger(ForgotPasswordUseCase.name);

  constructor(
    private readonly repository: PasswordResetRepository,
    private readonly tokens: AuthTokenManager,
    private readonly appUrl: AppUrlProvider,
    private readonly background: BackgroundTasks,
    private readonly mail: MailService,
  ) {}

  /**
   * Resolves after the account lookup only. Token issuing and email delivery run in the
   * background so response time is the same whether or not the account exists (no enumeration
   * through timing). Failures are logged and never surface to the caller.
   */
  async execute(rawEmail: string): Promise<void> {
    let user;
    try {
      user = await this.repository.findConfirmedUserByEmail(normalizeEmail(rawEmail));
    } catch (error) {
      this.logger.error(
        "Forgot-password lookup failed",
        error instanceof Error ? error.stack : error,
      );
      return;
    }
    if (!user) return;

    this.background.run(
      () => this.deliver(user),
      (error: unknown) => {
        // Never log the token or the link.
        this.logger.error(
          "Forgot-password delivery failed",
          error instanceof Error ? error.stack : error,
        );
      },
    );
  }

  private async deliver(user: { id: string; firstName: string; email: string }): Promise<void> {
    await this.repository.invalidateOpenResetTokens(user.id, new Date());
    const token = await this.tokens.issue(user.id, "password_reset");
    const resetUrl = buildResetUrl(this.appUrl.get(), token);
    await this.mail.send(
      buildPasswordResetEmail({ to: user.email, firstName: user.firstName, resetUrl }),
    );
  }
}
