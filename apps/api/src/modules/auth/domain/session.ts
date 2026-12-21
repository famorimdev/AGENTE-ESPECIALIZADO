export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type SessionUser = { id: string; firstName: string; lastName: string; email: string };

export type ActiveSession = { id: string; user: SessionUser; expiresAt: Date };

export type SessionRecord = {
  id: string;
  expiresAt: Date;
  revokedAt: Date | null;
  user: SessionUser;
};

export type SessionMeta = { userAgent?: string | null; ip?: string | null };

export type CreatedSession = { token: string; session: { id: string; expiresAt: Date } };

export type SessionErrorCode = "UNAUTHENTICATED" | "SESSION_REVOKED";

export class SessionError extends Error {
  constructor(
    readonly code: SessionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SessionError";
  }
}

/** Port: persistence of sessions. Only token hashes cross this boundary. */
export abstract class SessionRepository {
  /**
   * In a single transaction (serialized per user): revokes any active session of the user
   * and inserts the new one, so exactly one session stays active.
   */
  abstract replaceActive(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent: string | null;
    ip: string | null;
  }): Promise<{ id: string }>;

  abstract findByTokenHash(tokenHash: string): Promise<SessionRecord | null>;

  abstract revoke(sessionId: string, now: Date): Promise<void>;

  abstract revokeAllForUser(userId: string, now: Date): Promise<void>;
}
