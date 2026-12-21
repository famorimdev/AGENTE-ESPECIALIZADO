import { Inject, Injectable } from "@nestjs/common";
import type pg from "pg";
import { DATABASE_POOL } from "../../shared/infrastructure/database.module.js";
import { type NewUser, type UserRecord, UserRepository } from "../domain/user.js";

type UserRow = { id: string; email: string; email_confirmed_at: Date | null };

const toRecord = (row: UserRow): UserRecord => ({
  id: row.id,
  email: row.email,
  emailConfirmedAt: row.email_confirmed_at,
});

@Injectable()
export class PgUserRepository extends UserRepository {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {
    super();
  }

  async create(user: NewUser): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<UserRow>(
      `insert into public.users (first_name, last_name, email, password_hash)
       values ($1, $2, $3, $4)
       on conflict (lower(email)) do nothing
       returning id, email, email_confirmed_at`,
      [user.firstName, user.lastName, user.email, user.passwordHash],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<UserRow>(
      "select id, email, email_confirmed_at from public.users where lower(email) = lower($1)",
      [email],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }
}
