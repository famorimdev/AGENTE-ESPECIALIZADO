import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../../mail/application/mail.service.js";
import { AppUrlProvider } from "../../../shared/domain/app-url.provider.js";
import { PASSWORD_MAX_LENGTH } from "../../shared/domain/password-policy.js";
import { PasswordHasher } from "../../shared/domain/password-hasher.js";
import type { CreatedSession, SessionMeta, SessionUser } from "../../shared/domain/session.js";
import { SessionManager } from "../../shared/domain/session-manager.js";
import { UserRepository } from "../../shared/domain/user.repository.js";
import { buildForgotPasswordLink, buildNewSignInEmail } from "../domain/new-sign-in-email.js";
import { EmailNotConfirmedError, InvalidCredentialsError } from "../domain/sign-in.errors.js";

export type SignInInput = {
  /** Normalized (trimmed, lower-cased). */
  email: string;
  password: string;
};

export type SignInResult = { user: SessionUser; session: CreatedSession };

@Injectable()
export class SignInUseCase {
  private readonly logger = new Logger(SignInUseCase.name);
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly sessions: SessionManager,
    private readonly appUrl: AppUrlProvider,
    private readonly mail: MailService,
  ) {}

  /**
   * Unknown email, wrong password and over-long password are indistinguishable: a bcrypt compare
   * always runs (against a throwaway hash when there is no account), so timing stays comparable.
   * Only a correct password on an unconfirmed account reveals EmailNotConfirmedError.
   * The new-session email is sent after the session exists and its failure never blocks sign-in.
   */
  async execute(input: SignInInput, meta: SessionMeta): Promise<SignInResult> {
    const account = await this.users.findCredentialsByEmail(input.email);
    const tooLong = Buffer.byteLength(input.password) > PASSWORD_MAX_LENGTH;
    const hash = account?.passwordHash ?? (await this.getDummyHash());
    const matches = await this.passwords.compare(input.password, hash);
    if (!account || tooLong || !matches) throw new InvalidCredentialsError();
    if (!account.emailConfirmedAt) throw new EmailNotConfirmedError();

    const session = await this.sessions.create(account.id, meta);
    const user: SessionUser = {
      id: account.id,
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
    };
    await this.notify(user, meta);
    return { user, session };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.passwords.hash("dummy-password-for-timing-1");
    return this.dummyHash;
  }

  private async notify(user: SessionUser, meta: SessionMeta): Promise<void> {
    try {
      const message = buildNewSignInEmail({
        to: user.email,
        firstName: user.firstName,
        signedInAt: new Date(),
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null,
        forgotPasswordUrl: buildForgotPasswordLink(this.appUrl.get()),
      });
      await this.mail.send(message);
    } catch (error) {
      // Identifiers and the error name only: never credentials, tokens or the message body.
      const reason = error instanceof Error ? error.name : "UnknownError";
      this.logger.error(`Failed to send new sign-in email (userId=${user.id}, reason=${reason})`);
    }
  }
}
