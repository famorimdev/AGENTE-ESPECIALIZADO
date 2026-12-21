import { Injectable, Logger } from "@nestjs/common";
import { MailService } from "../../mail/application/mail.service.js";
import { PasswordService } from "../domain/password.service.js";
import { PASSWORD_MAX_LENGTH } from "../domain/password-policy.js";
import { buildForgotPasswordLink, buildNewSignInEmail } from "../domain/new-sign-in-email.js";
import type { CreatedSession, SessionMeta, SessionUser } from "../domain/session.js";
import type { SignInInput } from "../domain/sign-in.dto.js";
import { UserRepository } from "../domain/user.js";
import { SessionService } from "./session.service.js";

const DEFAULT_APP_URL = "http://localhost:5173";

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password.");
    this.name = "InvalidCredentialsError";
  }
}

export class EmailNotConfirmedError extends Error {
  constructor() {
    super("Confirm your email before signing in.");
    this.name = "EmailNotConfirmedError";
  }
}

export type SignInResult = { user: SessionUser; session: CreatedSession };

@Injectable()
export class SignInUseCase {
  private readonly logger = new Logger(SignInUseCase.name);
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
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
        forgotPasswordUrl: buildForgotPasswordLink(process.env.APP_URL ?? DEFAULT_APP_URL),
      });
      await this.mail.send(message);
    } catch (error) {
      // Identifiers and the error name only: never credentials, tokens or the message body.
      const reason = error instanceof Error ? error.name : "UnknownError";
      this.logger.error(`Failed to send new sign-in email (userId=${user.id}, reason=${reason})`);
    }
  }
}
