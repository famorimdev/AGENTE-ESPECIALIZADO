import { Inject, Injectable } from "@nestjs/common";
import type pg from "pg";
import { DATABASE_POOL } from "../../../shared/infrastructure/database.module.js";
import type { SessionRecord } from "../domain/session.js";
import { SessionRepository } from "../domain/session.repository.js";

type SessionRow = {
  id: string;
  expires_at: Date;
  revoked_at: Date | null;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
};

@Injectable()
export class PgSessionRepository extends SessionRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {
    super();
  }

  /**
   * The advisory lock serializes concurrent creations for the same user, so the revoke + insert
   * pair never interleaves. The partial unique index (sessions_one_active_per_user) stays as a backstop.
   */
  async replaceActive(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent: string | null;
    ip: string | null;
  }): Promise<{ id: string }> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [
        `session:${input.userId}`,
      ]);
      await client.query(
        "update public.sessions set revoked_at = now() where user_id = $1 and revoked_at is null",
        [input.userId],
      );
      const { rows } = await client.query<{ id: string }>(
        `insert into public.sessions (user_id, token_hash, expires_at, user_agent, ip)
         values ($1, $2, $3, $4, $5) returning id`,
        [input.userId, input.tokenHash, input.expiresAt, input.userAgent, input.ip],
      );
      await client.query("commit");
      return { id: rows[0]!.id };
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const { rows } = await this.pool.query<SessionRow>(
      `select s.id, s.expires_at, s.revoked_at, u.id as user_id, u.first_name, u.last_name, u.email
         from public.sessions s
         join public.users u on u.id = s.user_id
        where s.token_hash = $1`,
      [tokenHash],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      user: {
        id: row.user_id,
        firstName: row.first_name,
        lastName: row.last_name,
        email: row.email,
      },
    };
  }

  async revoke(sessionId: string, now: Date): Promise<void> {
    await this.pool.query(
      "update public.sessions set revoked_at = $2 where id = $1 and revoked_at is null",
      [sessionId, now],
    );
  }

  async revokeAllForUser(userId: string, now: Date): Promise<void> {
    await this.pool.query(
      "update public.sessions set revoked_at = $2 where user_id = $1 and revoked_at is null",
      [userId, now],
    );
  }
}
