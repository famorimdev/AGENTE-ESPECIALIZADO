import { Injectable } from "@nestjs/common";
import { type AuthTokenType, type ConsumedAuthToken, InvalidAuthTokenError } from "./auth-token.js";
import { AuthTokenRepository } from "./auth-token.repository.js";
import { TokenGenerator } from "./token-generator.js";
import { TokenHasher } from "./token-hasher.js";
import { TokenTtlResolver } from "./token-ttl-resolver.js";

/** Domain service shared by the flows that issue and burn single-use tokens. */
@Injectable()
export class AuthTokenManager {
  constructor(
    private readonly repository: AuthTokenRepository,
    private readonly generator: TokenGenerator,
    private readonly hasher: TokenHasher,
    private readonly ttl: TokenTtlResolver,
  ) {}

  /** Returns the plain token (to send by email). Only its hash is persisted. */
  async issue(userId: string, type: AuthTokenType, ttlMs?: number): Promise<string> {
    const token = this.generator.generate();
    await this.repository.insert({
      userId,
      type,
      tokenHash: this.hasher.hash(token),
      expiresAt: new Date(Date.now() + (ttlMs ?? this.ttl.ttlMs(type))),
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
      tokenHash: this.hasher.hash(token),
      type,
      now: new Date(),
    });
    if (!consumed) throw new InvalidAuthTokenError();
    return consumed;
  }
}
