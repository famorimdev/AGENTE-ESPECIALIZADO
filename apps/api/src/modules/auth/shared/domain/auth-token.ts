export const AUTH_TOKEN_TYPES = ["email_confirmation", "password_reset"] as const;
export type AuthTokenType = (typeof AUTH_TOKEN_TYPES)[number];

export const HOUR_MS = 60 * 60 * 1000;

/** Default time-to-live per token type; overridable per call or via env (see TokenTtlResolver). */
export const DEFAULT_TOKEN_TTL_MS: Record<AuthTokenType, number> = {
  email_confirmation: 24 * HOUR_MS,
  password_reset: 1 * HOUR_MS,
};

export type ConsumedAuthToken = { id: string; userId: string; type: AuthTokenType };

export class InvalidAuthTokenError extends Error {
  readonly code = "INVALID_AUTH_TOKEN";
  constructor() {
    // Intentionally generic: never reveal whether the token was unknown, expired, used or mistyped.
    super("Invalid or expired token");
    this.name = "InvalidAuthTokenError";
  }
}
