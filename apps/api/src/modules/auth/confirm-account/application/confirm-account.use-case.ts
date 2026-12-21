import { Injectable } from "@nestjs/common";
import { InvalidAuthTokenError } from "../../shared/domain/auth-token.js";
import { AuthTokenManager } from "../../shared/domain/auth-token-manager.js";
import type { CreatedSession, SessionMeta, SessionUser } from "../../shared/domain/session.js";
import { SessionManager } from "../../shared/domain/session-manager.js";
import { UserRepository } from "../../shared/domain/user.repository.js";

export type ConfirmAccountResult = { user: SessionUser; session: CreatedSession };

@Injectable()
export class ConfirmAccountUseCase {
  constructor(
    private readonly tokens: AuthTokenManager,
    private readonly users: UserRepository,
    private readonly sessions: SessionManager,
  ) {}

  /**
   * Burns the token first (atomic, so concurrent calls with the same token have a single winner),
   * confirms the email (idempotent) and opens a session that replaces any previous one.
   * Throws InvalidAuthTokenError for any token problem; it never reveals the reason.
   */
  async execute(token: string, meta: SessionMeta): Promise<ConfirmAccountResult> {
    const consumed = await this.tokens.consume(token, "email_confirmation");
    const user = await this.users.confirmEmail(consumed.userId, new Date());
    if (!user) throw new InvalidAuthTokenError();
    const session = await this.sessions.create(user.id, meta);
    return { user, session };
  }
}
