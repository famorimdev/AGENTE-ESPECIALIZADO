import type { AuthTokenType, ConsumedAuthToken } from "./auth-token.js";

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
