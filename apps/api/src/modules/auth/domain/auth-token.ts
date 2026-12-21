export const AUTH_TOKEN_TYPES = ["email_confirmation", "password_reset"] as const;
export type AuthTokenType = (typeof AUTH_TOKEN_TYPES)[number];

export const HOUR_MS = 60 * 60 * 1000;

/** Default time-to-live per token type; overridable per call or via env (see token-ttl.ts). */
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

/** Port: persistence of single-use tokens. Only hashes cross this boundary. */
export abstract class AuthTokenRepository {
  abstract insert(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;

  /** Atomically marks a valid token as used and returns it, or null if none matched. */
  abstract consume(input: {
    tokenHash: string;
    type: AuthTokenType;
    now: Date;
  }): Promise<ConsumedAuthToken | null>;

  /** Marks every unused token of the user and type as used, so only the next one issued is valid. */
  abstract invalidateOutstanding(input: {
    userId: string;
    type: AuthTokenType;
    now: Date;
  }): Promise<void>;
}
