import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ForgotPasswordPage } from "./forgot-password-page.tsx";

const NEUTRAL = {
  message: "If an account exists for this email, you will receive reset instructions shortly.",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ForgotPasswordPage", () => {
  it("submits the email and shows the neutral success screen with a link back", async () => {
    const fetchMock = vi.fn(async () => json(200, NEUTRAL));
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: " ada@example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    await screen.findByText(NEUTRAL.message);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/auth/forgot-password");
    expect(JSON.parse(String(init.body))).toEqual({ email: "ada@example.com" });
    expect(screen.getByRole("link", { name: "Back to sign in" }).getAttribute("href")).toBe(
      "/auth/sign-in",
    );
  });

  it("shows a loading state while the request is pending", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderPage();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    const button = await screen.findByRole("button", { name: "Sending…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("links the validation error to the field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(400, { statusCode: 400, code: "VALIDATION_ERROR", message: "Validation failed" }),
      ),
    );
    renderPage();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Email").getAttribute("aria-describedby")).toBe("email-error"),
    );
    expect(screen.getByRole("alert").textContent).toContain("valid email");
  });
});
