import { Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import { SessionService } from "../application/session.service.js";
import { type ActiveSession, SessionError, type SessionUser } from "../domain/session.js";
import { CurrentSession } from "./current-session.decorator.js";
import type { HttpRequest, HttpResponse } from "./http.js";
import { Public } from "./public.decorator.js";
import { clearSessionCookie, readSessionToken } from "./session-cookie.js";

@Controller("auth")
export class SessionController {
  constructor(private readonly sessions: SessionService) {}

  @Get("session")
  current(@CurrentSession() session: ActiveSession): SessionUser {
    const { id, firstName, lastName, email } = session.user;
    return { id, firstName, lastName, email };
  }

  /** Public so it stays idempotent: signing out without a (valid) session still returns 204. */
  @Public()
  @Post("sign-out")
  @HttpCode(204)
  async signOut(@Req() request: HttpRequest, @Res({ passthrough: true }) response: HttpResponse) {
    try {
      const session = await this.sessions.validate(readSessionToken(request));
      await this.sessions.revoke(session.id);
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
    }
    clearSessionCookie(response);
  }
}
