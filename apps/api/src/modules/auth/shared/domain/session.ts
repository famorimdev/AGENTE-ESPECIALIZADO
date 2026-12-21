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
