import { Inject, Injectable } from "@nestjs/common";
import type pg from "pg";
import { DATABASE_POOL } from "../../../shared/infrastructure/database.module.js";
import {
  PasswordChangeRepository,
  type PasswordChangeResult,
} from "../domain/password-change.repository.js";

@Injectable()
export class PgPasswordChangeRepository extends PasswordChangeRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {
    super();
  }

  async resetPassword(input: {
    tokenHash: string;
    passwordHash: string;
    now: Date;
  }): Promise<PasswordChangeResult | null> {
    const client = await this.pool.connect();
    try {
      await client.query("begin");
      // Single conditional UPDATE: concurrent consumers block on the row lock and the loser sees used_at set.
      const token = await client.query<{ user_id: string }>(
        `update public.auth_tokens
            set used_at = $2
          where token_hash = $1
            and type = 'password_reset'
            and used_at is null
            and expires_at > $2
          returning user_id`,
        [input.tokenHash, input.now],
      );
      const userId = token.rows[0]?.user_id;
      if (!userId) {
        await client.query("rollback");
        return null;
      }
      // Only confirmed accounts: a reset never confirms an account.
      const user = await client.query<{ id: string; first_name: string; email: string }>(
        `update public.users
            set password_hash = $2
          where id = $1 and email_confirmed_at is not null
          returning id, first_name, email`,
        [userId, input.passwordHash],
      );
      const row = user.rows[0];
      if (!row) {
        await client.query("rollback");
        return null;
      }
      await client.query(
        "update public.sessions set revoked_at = $2 where user_id = $1 and revoked_at is null",
        [userId, input.now],
      );
      await client.query("commit");
      return { userId: row.id, firstName: row.first_name, email: row.email };
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
