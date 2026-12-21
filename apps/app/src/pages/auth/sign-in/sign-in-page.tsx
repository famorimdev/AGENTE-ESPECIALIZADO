import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { SESSION_QUERY_KEY } from "../../../features/session/session.api.ts";
import { ApiError } from "../../../lib/api.ts";
import { signIn, type SignInValues } from "./sign-in.api.ts";
import {
  SIGN_IN_FIELDS,
  toSignInFieldErrors,
  validateSignIn,
  type SignInErrors,
  type SignInField,
} from "./sign-in.schema.ts";

const FIELD_META: Record<SignInField, { label: string; type: string; autoComplete: string }> = {
  email: { label: "Email", type: "email", autoComplete: "email" },
  password: { label: "Password", type: "password", autoComplete: "current-password" },
};

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
const linkClass = `rounded font-medium underline underline-offset-4 ${focusRing}`;
const inputClass = `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 ${focusRing}`;

const NETWORK_MESSAGE = "We could not reach the server. Please try again.";
const GENERIC_MESSAGE = "We could not sign you in. Please try again.";

export const PASSWORD_CHANGED_NOTICE = "Your password was changed. Sign in with your new password.";

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "NETWORK_ERROR") return NETWORK_MESSAGE;
    if (error.code === "INVALID_CREDENTIALS" || error.code === "EMAIL_NOT_CONFIRMED") {
      return error.message;
    }
  }
  return GENERIC_MESSAGE;
}

export function SignInPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const passwordChanged =
    (location.state as { passwordChanged?: unknown } | null)?.passwordChanged === true;

  const [values, setValues] = useState<SignInValues>({ email: "", password: "" });
  const [errors, setErrors] = useState<SignInErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function focusFirstInvalid(found: SignInErrors) {
    const first = SIGN_IN_FIELDS.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  }

  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: (user) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      void navigate("/app", { replace: true });
    },
    onError: (error) => {
      const fieldErrors =
        error instanceof ApiError && error.code === "VALIDATION_ERROR"
          ? toSignInFieldErrors(error.errors)
          : {};
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstInvalid(fieldErrors);
      } else {
        setFormError(messageFor(error));
      }
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    setFormError(null);
    const found = validateSignIn(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid(found);
      return;
    }
    mutation.mutate(values);
  }

  return (
    <section aria-labelledby="sign-in-title">
      <h1 id="sign-in-title" className="text-2xl font-semibold text-balance">
        Sign in
      </h1>
      {passwordChanged && (
        <p role="status" className="mt-4 rounded-lg bg-pale-sky p-3 text-sm text-slate-900">
          {PASSWORD_CHANGED_NOTICE}
        </p>
      )}
      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        {SIGN_IN_FIELDS.map((field) => {
          const meta = FIELD_META[field];
          const error = errors[field];
          const errorId = error ? `${field}-error` : undefined;
          return (
            <div key={field}>
              <label htmlFor={field} className="block text-sm font-medium text-slate-800">
                {meta.label}
              </label>
              <input
                id={field}
                name={field}
                type={meta.type}
                autoComplete={meta.autoComplete}
                spellCheck={false}
                value={values[field]}
                onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                aria-invalid={error ? true : undefined}
                aria-describedby={errorId}
                className={`${inputClass} ${error ? "border-red-700" : "border-slate-400"}`}
              />
              {error && (
                <p id={errorId} className="mt-1 text-sm text-red-800">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        {formError && (
          <p role="alert" className="rounded-lg bg-soft-blush p-3 text-sm text-red-900">
            {formError}
          </p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className={`w-full rounded-lg bg-powder-blue px-4 py-2.5 font-medium text-slate-900 hover:bg-pale-sky disabled:cursor-not-allowed disabled:opacity-70 ${focusRing}`}
        >
          {mutation.isPending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="mt-6 flex flex-col gap-2 text-sm text-slate-700">
        <p>
          <Link to="/auth/forgot-password" className={linkClass}>
            Forgot your password?
          </Link>
        </p>
        <p>
          Do not have an account?{" "}
          <Link to="/auth/sign-up" className={linkClass}>
            Create account
          </Link>
        </p>
      </div>
    </section>
  );
}
