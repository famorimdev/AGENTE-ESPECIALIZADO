import { type ExecutionContext, createParamDecorator } from "@nestjs/common";
import type { ActiveSession } from "../../shared/domain/session.js";
import type { HttpRequest } from "../../shared/interface/http.js";

/** Injects the session validated by AuthGuard into a handler parameter. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActiveSession | undefined =>
    context.switchToHttp().getRequest<HttpRequest>().session,
);
