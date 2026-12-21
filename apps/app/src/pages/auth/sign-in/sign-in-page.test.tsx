import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY } from "../../../features/session/session.api.ts";
import { SignInPage } from "./sign-in-page.tsx";

const user = { id: "u1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage(entry: string | { pathname: string; state: unknown } = "/auth/sign-in") {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/auth/sign-in" element={<SignInPage />} />
          <Route path="/app" element={<p>home</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SignInPage", () => {
  it("signs in, stores the session and goes to /app", async () => {
    const fetchMock = vi.fn(async () => json(200, user));
    vi.stubGlobal("fetch", fetchMock);
    const client = renderPage();
    fill(" ada@example.com ", "correct-horse-1");
    await screen.findByText("home");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/sign-in");
    expect(JSON.parse(String(init.body))).toEqual({
      email: "ada@example.com",
      password: "correct-horse-1",
    });
    expect(client.getQueryData(SESSION_QUERY_KEY)).toEqual(user);
  });

  it("validates required fields without calling the API and focuses the first invalid one", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required.")).toBeTruthy();
    expect(screen.getByText("Password is required.")).toBeTruthy();
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(screen.getByLabelText("Email"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the neutral invalid-credentials message as an alert", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(401, {
          statusCode: 401,
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        }),
      ),
    );
    renderPage();
    fill("ada@example.com", "wrong");
    expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password.");
    expect(screen.queryByText("home")).toBeNull();
  });

  it("shows the unconfirmed-email message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(403, {
          statusCode: 403,
          code: "EMAIL_NOT_CONFIRMED",
          message: "Confirm your email before signing in.",
        }),
      ),
    );
    renderPage();
    fill("ada@example.com", "correct-horse-1");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Confirm your email before signing in.",
    );
  });

  it("shows a network error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );
    renderPage();
    fill("ada@example.com", "correct-horse-1");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "We could not reach the server. Please try again.",
    );
  });

  it("disables the button while loading", async () => {
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((r) => (resolve = r))),
    );
    renderPage();
    fill("ada@example.com", "correct-horse-1");
    const button = await screen.findByRole("button", { name: "Signing in…" });
    expect(button.hasAttribute("disabled")).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    resolve(json(200, user));
    await waitFor(() => expect(screen.getByText("home")).toBeTruthy());
  });

  it("links to sign-up and forgot-password", () => {
    renderPage();
    expect(screen.getByRole("link", { name: "Create account" }).getAttribute("href")).toBe(
      "/auth/sign-up",
    );
    expect(screen.getByRole("link", { name: "Forgot your password?" }).getAttribute("href")).toBe(
      "/auth/forgot-password",
    );
  });

  it("shows the password-changed notice only when navigated with that state", () => {
    renderPage({ pathname: "/auth/sign-in", state: { passwordChanged: true } });
    expect(screen.getByRole("status").textContent).toBe(
      "Your password was changed. Sign in with your new password.",
    );
    cleanup();
    renderPage();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
