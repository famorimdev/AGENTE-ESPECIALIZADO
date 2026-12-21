import { Inject, Injectable } from "@nestjs/common";
import type pg from "pg";
import { DATABASE_POOL } from "../../../shared/infrastructure/database.module.js";
import type { AuthTokenType, ConsumedAuthToken } from "../domain/auth-token.js";
import { AuthTokenRepository } from "../domain/auth-token.repository.js";

@Injectable()
export class PgAuthTokenRepository extends AuthTokenRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {
    super();
  }

  async insert(input: {
    userId: string;
    type: AuthTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.pool.query(
      `insert into public.auth_tokens (user_id, type, token_hash, expires_at)
       values ($1, $2, $3, $4)`,
      [input.userId, input.type, input.tokenHash, input.expiresAt],
    );
  }

  /** A single UPDATE ... WHERE used_at IS NULL: concurrent consumers race on the row lock and only one wins. */
  async consume(input: {
    tokenHash: string;
    type: AuthTokenType;
    now: Date;
  }): Promise<ConsumedAuthToken | null> {
    const { rows } = await this.pool.query<{ id: string; user_id: string; type: AuthTokenType }>(
      `update public.auth_tokens
          set used_at = $3
        where token_hash = $1
          and type = $2
          and used_at is null
          and expires_at > $3
        returning id, user_id, type`,
      [input.tokenHash, input.type, input.now],
    );
    const row = rows[0];
    return row ? { id: row.id, userId: row.user_id, type: row.type } : null;
  }

  async invalidateOutstanding(input: {
    userId: string;
    type: AuthTokenType;
    now: Date;
  }): Promise<void> {
    await this.pool.query(
      `update public.auth_tokens
          set used_at = $3
        where user_id = $1 and type = $2 and used_at is null`,
      [input.userId, input.type, input.now],
    );
  }
}
