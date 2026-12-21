import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabasePool } from "../../../shared/infrastructure/database.module.js";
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

  it("finds credentials (with the hash) case-insensitively and null when unknown", async () => {
    expect(await repository.findCredentialsByEmail(email.toUpperCase())).toMatchObject({
      firstName: "Ada",
      lastName: "Lovelace",
      email,
      passwordHash: "hash",
    });
    expect(await repository.findCredentialsByEmail(`${randomUUID()}@example.com`)).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    expect(await repository.findByEmail(`${randomUUID()}@example.com`)).toBeNull();
  });

  it("confirms the email once and keeps the original timestamp on repeat", async () => {
    const created = await repository.findByEmail(email);
    const first = new Date("2026-01-01T00:00:00Z");
    expect(await repository.confirmEmail(created!.id, first)).toEqual({
      id: created!.id,
      firstName: "Ada",
      lastName: "Lovelace",
      email,
    });
    await repository.confirmEmail(created!.id, new Date("2026-02-02T00:00:00Z"));
    expect((await repository.findByEmail(email))!.emailConfirmedAt).toEqual(first);
  });

  it("returns null when confirming an unknown user", async () => {
    expect(await repository.confirmEmail(randomUUID(), new Date())).toBeNull();
  });
});
