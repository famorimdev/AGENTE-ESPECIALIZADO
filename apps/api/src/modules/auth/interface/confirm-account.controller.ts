import { BadRequestException, Body, Controller, HttpCode, Post, Req, Res } from "@nestjs/common";
import { ConfirmAccountUseCase } from "../application/confirm-account.use-case.js";
import { InvalidAuthTokenError } from "../domain/auth-token.js";
import type { SessionUser } from "../domain/session.js";
import type { HttpRequest, HttpResponse } from "./http.js";
import { Public } from "./public.decorator.js";
import { setSessionCookie } from "./session-cookie.js";

export const INVALID_TOKEN_MESSAGE = "This link is invalid or has expired.";
const MAX_TOKEN_LENGTH = 512;

/** Missing, malformed or unusable tokens all look the same to the caller. */
function invalidToken(): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    code: "INVALID_TOKEN",
    message: INVALID_TOKEN_MESSAGE,
  });
}

export function parseConfirmAccountToken(body: unknown): string {
  const token = (body as { token?: unknown } | null)?.token;
  if (typeof token !== "string" || token === "" || token.length > MAX_TOKEN_LENGTH) {
    throw invalidToken();
  }
  return token;
}

@Controller("auth")
export class ConfirmAccountController {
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
      if (error instanceof InvalidAuthTokenError) throw invalidToken();
      throw error;
    }
  }
}
