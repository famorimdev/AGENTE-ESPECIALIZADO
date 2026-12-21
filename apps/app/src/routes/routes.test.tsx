import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "../features/session/query-client.ts";
import { SessionProvider } from "../features/session/session-provider.tsx";
import { routes } from "./routes.tsx";

const user = { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return router;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const unauthenticated = () =>
  json(401, { statusCode: 401, code: "UNAUTHENTICATED", message: "Authentication required" });

describe("route protection", () => {
  it("redirects /app to /auth/sign-in without a session", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => unauthenticated()),
    );
    const router = renderAt("/app");
    await screen.findByRole("heading", { name: "Sign in" });
    expect(router.state.location.pathname).toBe("/auth/sign-in");
  });

  it("redirects / to /app with a session and greets the person", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, user)),
    );
    const router = renderAt("/");
    await screen.findByRole("heading", { level: 1, name: /Ada Lovelace/ });
    expect(router.state.location.pathname).toBe("/app");
  });

  it("redirects /auth/* to /app with a session", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(200, user)),
    );
    const router = renderAt("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: /Ada Lovelace/ });
    expect(router.state.location.pathname).toBe("/app");
  });

  it("keeps public auth pages reachable without a session", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => unauthenticated()),
    );
    const router = renderAt("/auth/forgot-password");
    await screen.findByRole("heading", { name: "Forgot password" });
    expect(router.state.location.pathname).toBe("/auth/forgot-password");
  });

  it("renders the 404 page for unknown routes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => unauthenticated()),
    );
    renderAt("/nope");
    await screen.findByRole("heading", { name: "Page not found" });
  });

  it("signs out from the home page and lands on /auth/sign-in", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/auth/sign-out") && init?.method === "POST") return json(204);
      return json(200, user);
    });
    vi.stubGlobal("fetch", fetchMock);
    const router = renderAt("/app");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/auth/sign-in"));
  });

  it("sends the person to sign-in when a later API call returns 401", async () => {
    let signedOutByServer = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith("/auth/sign-out")) {
          signedOutByServer = true;
          return json(401, {
            statusCode: 401,
            code: "SESSION_REVOKED",
            message: "Session is no longer valid",
          });
        }
        return signedOutByServer ? unauthenticated() : json(200, user);
      }),
    );
    const router = renderAt("/app");
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/auth/sign-in"));
  });
});
