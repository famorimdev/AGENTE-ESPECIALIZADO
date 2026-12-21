import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY } from "../../../features/session/session.api.ts";
import { ConfirmAccountPage } from "./confirm-account-page.tsx";

const user = { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function Location() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

function renderPage(initial: string) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[initial]}>
          <Routes>
            <Route path="/auth/confirm-account" element={<ConfirmAccountPage />} />
            <Route path="/app" element={<p>home</p>} />
          </Routes>
          <Location />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ConfirmAccountPage", () => {
  it("confirms once (even under StrictMode), stores the session and goes to /app", async () => {
    const fetchMock = vi.fn(async () => json(200, user));
    vi.stubGlobal("fetch", fetchMock);
    const client = renderPage("/auth/confirm-account?token=abc");

    expect(screen.getByRole("status").textContent).toBe("Confirming your account…");
    await screen.findByText("home");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/confirm-account");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ token: "abc" });
    expect(client.getQueryData(SESSION_QUERY_KEY)).toEqual(user);
    expect(screen.getByTestId("location").textContent).toBe("/app");
  });

  it("removes the token from the URL while the request is pending", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderPage("/auth/confirm-account?token=abc");
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe("/auth/confirm-account"),
    );
  });

  it("shows the error with sign-in and sign-up links for an invalid token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(400, {
          statusCode: 400,
          code: "INVALID_TOKEN",
          message: "This link is invalid or has expired.",
        }),
      ),
    );
    renderPage("/auth/confirm-account?token=bad");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This link is invalid or has expired.",
    );
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
      "/auth/sign-in",
    );
    expect(screen.getByRole("link", { name: "Create account" }).getAttribute("href")).toBe(
      "/auth/sign-up",
    );
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("shows the error without calling the API when the token is missing", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPage("/auth/confirm-account");
    expect(screen.getByRole("alert").textContent).toBe("This link is invalid or has expired.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers a retry on network failure using the original token", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(json(200, user));
    vi.stubGlobal("fetch", fetchMock);
    renderPage("/auth/confirm-account?token=abc");
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByText("home");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ token: "abc" });
  });
});
