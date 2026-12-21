import { describe, expect, it } from "vitest";
import { CryptoTokenGenerator } from "./crypto-token-generator.js";

describe("CryptoTokenGenerator", () => {
  const generator = new CryptoTokenGenerator();

  it("generates base64url tokens with at least 32 random bytes", () => {
    const token = generator.generate();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(Buffer.from(token, "base64url").length).toBeGreaterThanOrEqual(32);
  });

  it("generates a different token each time", () => {
    expect(generator.generate()).not.toBe(generator.generate());
  });
});
