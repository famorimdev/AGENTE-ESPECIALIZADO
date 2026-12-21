import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import {
  EmailNotConfirmedError,
  InvalidCredentialsError,
  SignInUseCase,
} from "../application/sign-in.use-case.js";
import type { SessionUser } from "../domain/session.js";
import { parseSignIn } from "../domain/sign-in.dto.js";
import type { HttpRequest, HttpResponse } from "./http.js";
import { Public } from "./public.decorator.js";
import { setSessionCookie } from "./session-cookie.js";

export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
export const EMAIL_NOT_CONFIRMED_MESSAGE = "Confirm your email before signing in.";

@Controller("auth")
export class SignInController {
  constructor(private readonly signIn: SignInUseCase) {}

  @Public()
  @Post("sign-in")
  @HttpCode(200)
  async handle(
    @Body() body: unknown,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) response: HttpResponse,
  ): Promise<SessionUser> {
    const parsed = parseSignIn(body);
    if (!parsed.ok) {
      throw new BadRequestException({
        statusCode: 400,
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        errors: parsed.errors,
      });
    }
    try {
      const { user, session } = await this.signIn.execute(parsed.value, {
        userAgent: request.headers["user-agent"] ?? null,
        ip: request.ip ?? null,
      });
      setSessionCookie(response, session.token, session.session.expiresAt);
      return user;
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        throw new UnauthorizedException({
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
          message: INVALID_CREDENTIALS_MESSAGE,
        });
      }
      if (error instanceof EmailNotConfirmedError) {
        throw new ForbiddenException({
          statusCode: 403,
          code: "EMAIL_NOT_CONFIRMED",
          message: EMAIL_NOT_CONFIRMED_MESSAGE,
        });
      }
      throw error;
    }
  }
}
