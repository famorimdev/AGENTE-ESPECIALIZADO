import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ApiError } from "../../../lib/api.ts";
import { requestPasswordReset } from "./forgot-password.api.ts";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const mutation = useMutation({ mutationFn: requestPasswordReset });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate(email.trim());
  }

  if (mutation.isSuccess) {
    return (
      <section aria-labelledby="forgot-title">
        <h1 id="forgot-title" className="text-2xl font-semibold">
          Check your email
        </h1>
        <p role="status" className="mt-2 text-slate-700">
          {mutation.data.message}
        </p>
        <Link
          to="/auth/sign-in"
          className={`mt-6 inline-block rounded text-sm font-medium text-slate-800 underline underline-offset-4 ${focusRing}`}
        >
          Back to sign in
        </Link>
      </section>
    );
  }

  const error = mutation.error;
  const message =
    error instanceof ApiError && error.code === "VALIDATION_ERROR"
      ? "Enter a valid email address."
      : error
        ? "We could not send your request. Please try again."
        : null;

  return (
    <section aria-labelledby="forgot-title">
      <h1 id="forgot-title" className="text-2xl font-semibold">
        Forgot password
      </h1>
      <p className="mt-2 text-slate-700">
        Enter your email and we will send you a link to reset it.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? "email-error" : undefined}
            className={`mt-1 block w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base ${focusRing}`}
          />
          {message ? (
            <p id="email-error" role="alert" className="mt-1 text-sm text-red-700">
              {message}
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className={`w-full rounded-lg bg-powder-blue px-4 py-2 font-medium text-slate-900 hover:bg-pale-sky disabled:cursor-not-allowed disabled:opacity-70 ${focusRing}`}
        >
          {mutation.isPending ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <Link
        to="/auth/sign-in"
        className={`mt-6 inline-block rounded text-sm font-medium text-slate-800 underline underline-offset-4 ${focusRing}`}
      >
        Back to sign in
      </Link>
    </section>
  );
}
