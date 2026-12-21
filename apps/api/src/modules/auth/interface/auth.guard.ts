import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SessionService } from "../application/session.service.js";
import { SessionError } from "../domain/session.js";
import type { HttpRequest, HttpResponse } from "./http.js";
import { IS_PUBLIC_KEY } from "./public.decorator.js";
import { clearSessionCookie, readSessionToken } from "./session-cookie.js";

/** Global guard: every route requires a valid session unless marked with @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<HttpRequest>();
    try {
      request.session = await this.sessions.validate(readSessionToken(request));
      return true;
    } catch (error) {
      if (!(error instanceof SessionError)) throw error;
      clearSessionCookie(http.getResponse<HttpResponse>());
      throw new UnauthorizedException({
        statusCode: 401,
        code: error.code,
        message: error.message,
      });
    }
  }
}
