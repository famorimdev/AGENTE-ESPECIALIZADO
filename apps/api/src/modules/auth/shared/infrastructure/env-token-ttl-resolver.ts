import { Injectable } from "@nestjs/common";
import { type AuthTokenType, DEFAULT_TOKEN_TTL_MS } from "../domain/auth-token.js";
import { TokenTtlResolver } from "../domain/token-ttl-resolver.js";

const ENV_BY_TYPE: Record<AuthTokenType, string> = {
  email_confirmation: "AUTH_EMAIL_CONFIRMATION_TTL_SECONDS",
  password_reset: "AUTH_PASSWORD_RESET_TTL_SECONDS",
};

/** Resolves the TTL (ms): env override in seconds when valid, otherwise the default. */
export function resolveTokenTtlMs(
  type: AuthTokenType,
  env: NodeJS.ProcessEnv = process.env,
): number {
  const seconds = Number(env[ENV_BY_TYPE[type]]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DEFAULT_TOKEN_TTL_MS[type];
}

@Injectable()
export class EnvTokenTtlResolver extends TokenTtlResolver {
  ttlMs(type: AuthTokenType): number {
    return resolveTokenTtlMs(type);
  }
}
