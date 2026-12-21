import type { AuthTokenType } from "./auth-token.js";

/** Port: resolves the time-to-live (ms) of an auth token type. */
export abstract class TokenTtlResolver {
  abstract ttlMs(type: AuthTokenType): number;
}
