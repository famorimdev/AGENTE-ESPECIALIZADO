import { Controller, Get } from "@nestjs/common";
import type { ActiveSession, SessionUser } from "../../shared/domain/session.js";
import { CurrentSession } from "./current-session.decorator.js";

/**
 * No use-case on purpose: AuthGuard already validated the session through ValidateSessionUseCase,
 * so this handler only projects it (documented exception to the 1:1 handler/use-case rule).
 */
@Controller("auth")
export class SessionRequestHandler {
  @Get("session")
  handle(@CurrentSession() session: ActiveSession): SessionUser {
    const { id, firstName, lastName, email } = session.user;
    return { id, firstName, lastName, email };
  }
}
