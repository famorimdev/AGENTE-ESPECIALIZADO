import { Inject, Injectable } from "@nestjs/common";
import type pg from "pg";
import { DATABASE_POOL } from "../../../shared/infrastructure/database.module.js";
import {
  PasswordResetRepository,
  type ResetCandidate,
} from "../domain/password-reset.repository.js";

@Injectable()
export class PgPasswordResetRepository extends PasswordResetRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {
    super();
  }

  async findConfirmedUserByEmail(normalizedEmail: string): Promise<ResetCandidate | null> {
    const { rows } = await this.pool.query<{ id: string; first_name: string; email: string }>(
      `select id, first_name, email
         from public.users
        where lower(email) = $1 and email_confirmed_at is not null`,
      [normalizedEmail],
    );
    const row = rows[0];
    return row ? { id: row.id, firstName: row.first_name, email: row.email } : null;
  }

  async invalidateOpenResetTokens(userId: string, now: Date): Promise<void> {
    await this.pool.query(
      `update public.auth_tokens
          set used_at = $2
        where user_id = $1 and type = 'password_reset' and used_at is null and expires_at > $2`,
      [userId, now],
    );
  }
}
