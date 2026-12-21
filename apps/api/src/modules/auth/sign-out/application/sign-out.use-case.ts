import { Injectable } from "@nestjs/common";
import { SessionError } from "../../shared/domain/session.js";
import { SessionManager } from "../../shared/domain/session-manager.js";

@Injectable()
export class SignOutUseCase {
  constructor(private readonly sessions: SessionManager) {}

  /**
   * Idempotent: a missing, unknown, expired or already revoked session is not an error.
   * Any other failure propagates.
   */
  async execute(token: string | undefined): Promise<void> {
    try {
      const session = await this.sessions.validate(token);
      await this.sessions.revoke(session.id);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
    }
  }
}
