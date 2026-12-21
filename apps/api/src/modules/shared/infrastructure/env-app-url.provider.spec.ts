import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_APP_URL, EnvAppUrlProvider } from "./env-app-url.provider.js";

describe("EnvAppUrlProvider", () => {
  const original = process.env.APP_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = original;
  });

  it("falls back to the default when APP_URL is not set", () => {
    delete process.env.APP_URL;
    expect(new EnvAppUrlProvider().get()).toBe(DEFAULT_APP_URL);
  });

  it("uses APP_URL when set", () => {
    process.env.APP_URL = "https://app.example.com";
    expect(new EnvAppUrlProvider().get()).toBe("https://app.example.com");
  });
});
