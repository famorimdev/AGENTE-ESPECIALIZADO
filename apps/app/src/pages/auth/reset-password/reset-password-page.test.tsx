import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResetPasswordPage } from "./reset-password-page.tsx";

function json(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function Probe() {
  const location = useLocation();
  return (
    <p data-testid="where">
      {location.pathname}
      {location.search}|{JSON.stringify(location.state)}
    </p>
  );
}

function renderAt(path: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<Probe />} />
        </Routes>
        <WhereAmI />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function WhereAmI() {
  const location = useLocation();
  return <output data-testid="url">{location.pathname + location.search}</output>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function fill(password: string, confirmation: string) {
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirmation } });
  fireEvent.click(screen.getByRole("button", { name: "Change password" }));
}

describe("ResetPasswordPage", () => {
  it("shows an error with a link to forgot-password when the token is missing", () => {
    renderAt("/auth/reset-password");
    expect(screen.getByRole("alert").textContent).toContain("invalid or has expired");
    expect(screen.getByRole("link", { name: "Request a new link" }).getAttribute("href")).toBe(
      "/auth/forgot-password",
    );
  });

  it("removes the token from the URL but still submits it", async () => {
    const fetchMock = vi.fn(async () => json(204));
    vi.stubGlobal("fetch", fetchMock);
    renderAt("/auth/reset-password?token=abc_123");
    await waitFor(() => expect(screen.getByTestId("url").textContent).toBe("/auth/reset-password"));
    fill("newpass456", "newpass456");

    await waitFor(() => expect(screen.getByTestId("where").textContent).toContain("/auth/sign-in"));
    expect(screen.getByTestId("where").textContent).toContain('"passwordChanged":true');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/reset-password");
    expect(JSON.parse(String(init.body))).toEqual({
      token: "abc_123",
      password: "newpass456",
      passwordConfirmation: "newpass456",
    });
  });

  it("blocks mismatched passwords on the client without calling the API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderAt("/auth/reset-password?token=abc");
    fill("newpass456", "different1");
    const field = screen.getByLabelText("Confirm password");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toContain("passwordConfirmation-error");
    expect(screen.getByText("Passwords do not match.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the policy indicator updating as the person types", () => {
    renderAt("/auth/reset-password?token=abc");
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "abcdefgh1" } });
    expect(screen.getAllByText(/\(met\)/)).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "abc" } });
    expect(screen.getAllByText(/\(not met\)/).length).toBeGreaterThan(0);
  });

  it("shows a loading state while the request is pending", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderAt("/auth/reset-password?token=abc");
    fill("newpass456", "newpass456");
    const button = await screen.findByRole("button", { name: "Changing password…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("offers a new request when the API says INVALID_TOKEN", async () => {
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
    renderAt("/auth/reset-password?token=abc");
    fill("newpass456", "newpass456");
    await screen.findByRole("link", { name: "Request a new link" });
  });

  it("maps API field errors onto the fields", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(400, {
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          errors: [{ field: "passwordConfirmation", message: "Passwords do not match." }],
        }),
      ),
    );
    renderAt("/auth/reset-password?token=abc");
    fill("newpass456", "newpass456");
    await waitFor(() =>
      expect(screen.getByLabelText("Confirm password").getAttribute("aria-invalid")).toBe("true"),
    );
  });
});
