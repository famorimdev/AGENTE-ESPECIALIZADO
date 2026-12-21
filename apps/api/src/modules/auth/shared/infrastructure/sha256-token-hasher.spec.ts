import { describe, expect, it } from "vitest";
import { Sha256TokenHasher } from "./sha256-token-hasher.js";

describe("Sha256TokenHasher", () => {
  const hasher = new Sha256TokenHasher();

  it("is deterministic and returns a 64-char hex digest", () => {
    expect(hasher.hash("abc")).toBe(hasher.hash("abc"));
    expect(hasher.hash("abc")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("matches the known SHA-256 of 'abc'", () => {
    expect(hasher.hash("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
