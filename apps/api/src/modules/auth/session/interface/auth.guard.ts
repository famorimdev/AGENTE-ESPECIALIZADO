import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { SessionError } from "../../shared/domain/session.js";
import type { HttpRequest, HttpResponse } from "../../shared/interface/http.js";
import { IS_PUBLIC_KEY } from "../../shared/interface/public.decorator.js";
import { clearSessionCookie, readSessionToken } from "../../shared/interface/session-cookie.js";
import { ValidateSessionUseCase } from "../application/validate-session.use-case.js";

/** Global guard: every route requires a valid session unless marked with @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly validateSession: ValidateSessionUseCase,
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
      request.session = await this.validateSession.execute(readSessionToken(request));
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
