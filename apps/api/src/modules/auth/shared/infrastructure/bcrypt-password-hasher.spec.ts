import { describe, expect, it } from "vitest";
import { BCRYPT_COST, BcryptPasswordHasher } from "./bcrypt-password-hasher.js";

describe("BcryptPasswordHasher", () => {
  const service = new BcryptPasswordHasher();

  it("hashes with bcrypt and never embeds the password", async () => {
    const hash = await service.hash("Sup3rSecret");
    expect(hash).not.toContain("Sup3rSecret");
    expect(hash).toMatch(new RegExp(`^\\$2[aby]\\$${BCRYPT_COST}\\$`));
  });

  it("uses a different salt on every hash", async () => {
    expect(await service.hash("Sup3rSecret")).not.toBe(await service.hash("Sup3rSecret"));
  });

  it("accepts the right password and rejects a wrong one", async () => {
    const hash = await service.hash("Sup3rSecret");
    expect(await service.compare("Sup3rSecret", hash)).toBe(true);
    expect(await service.compare("wrong-pass1", hash)).toBe(false);
  });
});
