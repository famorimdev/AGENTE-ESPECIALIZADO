import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../mail/application/mail.service.js";
import { normalizeEmail } from "../../shared/domain/normalize-email.js";
import { PasswordResetRepository } from "../domain/password-reset.repository.js";
import { buildPasswordResetEmail, buildResetUrl } from "../domain/password-reset-email.js";
import { TokenService } from "./token.service.js";

export const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for this email, you will receive reset instructions shortly.";

const DEFAULT_APP_URL = "http://localhost:5173";

@Injectable()
export class ForgotPasswordUseCase {
  private readonly logger = new Logger(ForgotPasswordUseCase.name);
  private readonly inFlight = new Set<Promise<void>>();

  constructor(
    private readonly repository: PasswordResetRepository,
    private readonly tokens: TokenService,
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

    const job = this.deliver(user).catch((error: unknown) => {
      // Never log the token or the link.
      this.logger.error(
        "Forgot-password delivery failed",
        error instanceof Error ? error.stack : error,
      );
    });
    this.inFlight.add(job);
    void job.finally(() => this.inFlight.delete(job));
  }

  /** Resolves when background deliveries finish (tests and graceful shutdown). */
  async whenIdle(): Promise<void> {
    await Promise.all(this.inFlight);
  }

  private async deliver(user: { id: string; firstName: string; email: string }): Promise<void> {
    await this.repository.invalidateOpenResetTokens(user.id, new Date());
    const token = await this.tokens.issue(user.id, "password_reset");
    const resetUrl = buildResetUrl(process.env.APP_URL ?? DEFAULT_APP_URL, token);
    await this.mail.send(
      buildPasswordResetEmail({ to: user.email, firstName: user.firstName, resetUrl }),
    );
  }
}
