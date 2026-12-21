import { randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import {
  type ActiveSession,
  type CreatedSession,
  SESSION_TTL_MS,
  SessionError,
  type SessionMeta,
  SessionRepository,
} from "../domain/session.js";
import { TOKEN_BYTES, hashToken } from "./token.service.js";

@Injectable()
export class SessionService {
  constructor(private readonly repository: SessionRepository) {}

  /**
   * Creates the session and revokes the user's previous one atomically (last session wins).
   * Returns the plain token (for the cookie); only its SHA-256 hash is persisted.
   */
  async create(
    userId: string,
    meta: SessionMeta = {},
    ttlMs: number = SESSION_TTL_MS,
  ): Promise<CreatedSession> {
    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    const expiresAt = new Date(Date.now() + ttlMs);
    const { id } = await this.repository.replaceActive({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    });
    return { token, session: { id, expiresAt } };
  }

  /** Throws SessionError when the token is unknown, expired or revoked. */
  async validate(token: string | undefined): Promise<ActiveSession> {
    if (!token) throw new SessionError("UNAUTHENTICATED", "Authentication required");
    const record = await this.repository.findByTokenHash(hashToken(token));
    if (!record) throw new SessionError("UNAUTHENTICATED", "Authentication required");
    if (record.revokedAt) {
      throw new SessionError("SESSION_REVOKED", "Session is no longer valid");
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      throw new SessionError("UNAUTHENTICATED", "Session expired");
    }
    return { id: record.id, user: record.user, expiresAt: record.expiresAt };
  }

  async revoke(sessionId: string): Promise<void> {
    await this.repository.revoke(sessionId, new Date());
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.repository.revokeAllForUser(userId, new Date());
  }
}
