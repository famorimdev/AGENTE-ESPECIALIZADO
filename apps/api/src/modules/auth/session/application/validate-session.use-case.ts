import { Injectable } from "@nestjs/common";
import type { ActiveSession } from "../../shared/domain/session.js";
import { SessionManager } from "../../shared/domain/session-manager.js";

@Injectable()
export class ValidateSessionUseCase {
  constructor(private readonly sessions: SessionManager) {}

  /** Throws SessionError when the token is missing, unknown, expired or revoked. */
  async execute(token: string | undefined): Promise<ActiveSession> {
    return this.sessions.validate(token);
  }
}
