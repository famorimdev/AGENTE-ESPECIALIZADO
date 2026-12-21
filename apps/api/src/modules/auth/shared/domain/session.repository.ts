import type { SessionRecord } from "./session.js";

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
