import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabasePool } from "../../shared/infrastructure/database.module.js";
import { PgUserRepository } from "./pg-user.repository.js";

// Requires local infra with migrations applied (`npm run infra:up && npm run db:migrate`).
describe("PgUserRepository (integration)", () => {
  const pool = createDatabasePool();
  const repository = new PgUserRepository(pool);
  const email = `${randomUUID()}@example.com`;
  const user = { firstName: "Ada", lastName: "Lovelace", email, passwordHash: "hash" };

  afterAll(async () => {
    await pool.query("delete from public.users where email = $1", [email]);
    await pool.end();
  });

  it("creates an unconfirmed user and finds it case-insensitively", async () => {
    const created = await repository.create(user);
    expect(created).toMatchObject({ email, emailConfirmedAt: null });
    expect(await repository.findByEmail(email.toUpperCase())).toMatchObject({ id: created!.id });
  });

  it("returns null instead of throwing when the email is taken", async () => {
    expect(await repository.create(user)).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    expect(await repository.findByEmail(`${randomUUID()}@example.com`)).toBeNull();
  });
});
