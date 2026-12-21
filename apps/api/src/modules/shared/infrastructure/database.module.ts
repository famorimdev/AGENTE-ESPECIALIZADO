import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import pg from "pg";

export const DATABASE_POOL = Symbol("DATABASE_POOL");

export const DEFAULT_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export function createDatabasePool(
  connectionString = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
): pg.Pool {
  return new pg.Pool({ connectionString });
}

@Injectable()
class DatabaseShutdown implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly pool: pg.Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

/** Direct Postgres access (no ORM). Shared by every module that persists data. */
@Global()
@Module({
  providers: [{ provide: DATABASE_POOL, useFactory: () => createDatabasePool() }, DatabaseShutdown],
  exports: [DATABASE_POOL],
})
export class DatabaseModule {}
