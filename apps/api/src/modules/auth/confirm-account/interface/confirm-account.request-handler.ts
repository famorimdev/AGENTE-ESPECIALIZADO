import { Body, Controller, HttpCode, Post, Req, Res } from "@nestjs/common";
import { InvalidAuthTokenError } from "../../shared/domain/auth-token.js";
import type { SessionUser } from "../../shared/domain/session.js";
import type { HttpRequest, HttpResponse } from "../../shared/interface/http.js";
import { invalidTokenException } from "../../shared/interface/invalid-token.exception.js";
import { Public } from "../../shared/interface/public.decorator.js";
import { setSessionCookie } from "../../shared/interface/session-cookie.js";
import { ConfirmAccountUseCase } from "../application/confirm-account.use-case.js";
import { parseConfirmAccountToken } from "./confirm-account.dto.js";

@Controller("auth")
export class ConfirmAccountRequestHandler {
  constructor(private readonly confirmAccount: ConfirmAccountUseCase) {}

  /** POST (never GET): email scanners prefetch links and would burn a single-use token. */
  @Public()
  @Post("confirm-account")
  @HttpCode(200)
  async handle(
    @Body() body: unknown,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: HttpResponse,
  ): Promise<SessionUser> {
    const token = parseConfirmAccountToken(body);
    try {
      const { user, session } = await this.confirmAccount.execute(token, {
        userAgent: request.headers["user-agent"] ?? null,
        ip: request.ip ?? null,
      });
      setSessionCookie(response, session.token, session.session.expiresAt);
      const { id, firstName, lastName, email } = user;
      return { id, firstName, lastName, email };
    } catch (error) {
      if (error instanceof InvalidAuthTokenError) throw invalidTokenException();
      throw error;
    }
  }
}
