import { describe, expect, it } from "vitest";
import { readSessionToken } from "./session-cookie.js";

const req = (cookie?: string) => ({ headers: { cookie } });

describe("readSessionToken", () => {
  it("reads the session cookie among others", () => {
    expect(readSessionToken(req("a=1; session=abc_DEF-123; b=2"))).toBe("abc_DEF-123");
  });
  it("returns undefined when absent, empty or malformed", () => {
    expect(readSessionToken(req())).toBeUndefined();
    expect(readSessionToken(req("a=1"))).toBeUndefined();
    expect(readSessionToken(req("session="))).toBeUndefined();
    expect(readSessionToken(req("session=%E0%A4%A"))).toBeUndefined();
  });
});
