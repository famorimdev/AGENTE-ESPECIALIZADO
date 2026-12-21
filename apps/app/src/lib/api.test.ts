import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch } from "./api.ts";

afterEach(() => vi.unstubAllGlobals());

describe("apiFetch", () => {
  it("calls /api/v1 with same-origin credentials and parses JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"message":"Hello World"}'));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiFetch("/")).resolves.toEqual({ message: "Hello World" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("returns undefined on 204", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(apiFetch("/x")).resolves.toBeUndefined();
  });

  it("throws a typed ApiError with the standard body", async () => {
    const body = { statusCode: 400, code: "INVALID_INPUT", message: "Invalid input." };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 400 })),
    );
    await expect(apiFetch("/x")).rejects.toMatchObject({ statusCode: 400, code: "INVALID_INPUT" });
  });

  it("throws a typed network error when the API is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    const error = await apiFetch("/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "NETWORK_ERROR", statusCode: 0 });
  });
});
