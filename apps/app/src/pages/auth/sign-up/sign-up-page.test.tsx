import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignUpPage } from "./sign-up-page.tsx";
import { validateSignUp } from "./sign-up.schema.ts";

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
        <SignUpPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fill(values: Partial<Record<string, string>> = {}) {
  const data = {
    "First name": "Ada",
    "Last name": "Lovelace",
    Email: "ada@example.com",
    Password: "abcdefg1",
    ...values,
  };
  for (const [label, value] of Object.entries(data)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Create account" }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("validateSignUp", () => {
  it("mirrors the API policy", () => {
    expect(
      validateSignUp({ firstName: "A", lastName: "B", email: "a@b.co", password: "abcdefg1" }),
    ).toEqual({});
    const errors = validateSignUp({
      firstName: " ",
      lastName: "",
      email: "x",
      password: "abcdefgh",
    });
    expect(Object.keys(errors)).toEqual(["firstName", "lastName", "email", "password"]);
    expect(
      validateSignUp({ firstName: "A", lastName: "B", email: "a@b.co", password: "a1".repeat(37) })
        .password,
    ).toMatch(/at most 72/);
  });
});

describe("SignUpPage", () => {
  it("shows field errors without calling the API and focuses the first invalid field", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    submit();
    expect(fetchMock).not.toHaveBeenCalled();
    const first = screen.getByLabelText("First name");
    expect(document.activeElement).toBe(first);
    expect(first.getAttribute("aria-invalid")).toBe("true");
    expect(first.getAttribute("aria-describedby")).toBe("firstName-error");
    expect(screen.getByText("First name is required.").getAttribute("id")).toBe("firstName-error");
    expect(screen.getByLabelText("Password").getAttribute("aria-describedby")).toContain(
      "password-hint",
    );
  });

  it("submits, disables the button while loading and shows the success screen", async () => {
    let resolve!: (r: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    fill({ Email: "  Ada@Example.com " });
    submit();
    const busy = await screen.findByRole("button", { name: "Creating account…" });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    const [path, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/v1/auth/sign-up");
    expect(JSON.parse(String(init.body))).toEqual({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "Ada@Example.com",
      password: "abcdefg1",
    });
    resolve(json(201, { message: "Check your email to confirm your account." }));
    const heading = await screen.findByRole("heading", { name: "Check your email" });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getByRole("status").textContent).toContain(
      "Check your email to confirm your account.",
    );
    expect(screen.getByRole("link", { name: "Back to sign in" }).getAttribute("href")).toBe(
      "/auth/sign-in",
    );
  });

  it("maps 400 VALIDATION_ERROR errors to the fields", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        json(400, {
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          errors: [{ field: "email", message: "Enter a valid email address." }],
        }),
      ),
    );
    renderPage();
    fill();
    submit();
    expect(await screen.findByText("Enter a valid email address.")).toBeTruthy();
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
  });

  it("shows a form-level alert when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(500, { statusCode: 500, code: "X", message: "boom" })),
    );
    renderPage();
    fill();
    submit();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "could not create your account",
    );
  });

  it("links to sign in", () => {
    renderPage();
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
      "/auth/sign-in",
    );
  });
});
