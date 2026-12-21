import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import {
  type AuthTokenType,
  AuthTokenRepository,
  type ConsumedAuthToken,
  InvalidAuthTokenError,
} from "../domain/auth-token.js";
import { resolveTokenTtlMs } from "../domain/token-ttl.js";

export const TOKEN_BYTES = 32;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

@Injectable()
export class TokenService {
  constructor(private readonly repository: AuthTokenRepository) {}

  /** Returns the plain token (to send by email). Only its SHA-256 hash is persisted. */
  async issue(
    userId: string,
    type: AuthTokenType,
    ttlMs: number = resolveTokenTtlMs(type),
  ): Promise<string> {
    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.repository.insert({
      userId,
      type,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + ttlMs),
    });
    return token;
  }

  /** Burns every unused token of this user and type (used before re-issuing). */
  async invalidateOutstanding(userId: string, type: AuthTokenType): Promise<void> {
    await this.repository.invalidateOutstanding({ userId, type, now: new Date() });
  }

  /** Validates and burns a token. Throws InvalidAuthTokenError when unknown, expired, used or mistyped. */
  async consume(token: string, type: AuthTokenType): Promise<ConsumedAuthToken> {
    const consumed = await this.repository.consume({
      tokenHash: hashToken(token),
      type,
      now: new Date(),
    });
    if (!consumed) throw new InvalidAuthTokenError();
    return consumed;
  }
}
