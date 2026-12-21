import { type ExecutionContext, createParamDecorator } from "@nestjs/common";
import type { ActiveSession } from "../domain/session.js";
import type { HttpRequest } from "./http.js";

/** Injects the session validated by AuthGuard into a handler parameter. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActiveSession | undefined =>
    context.switchToHttp().getRequest<HttpRequest>().session,
);
