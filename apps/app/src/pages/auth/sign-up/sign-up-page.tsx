import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ApiError } from "../../../lib/api.ts";
import { signUp } from "./sign-up.api.ts";
import {
  SIGN_UP_FIELDS,
  toFieldErrors,
  validateSignUp,
  type SignUpErrors,
  type SignUpField,
  type SignUpValues,
} from "./sign-up.schema.ts";

const FIELD_META: Record<
  SignUpField,
  { label: string; type: string; autoComplete: string; hint?: string }
> = {
  firstName: { label: "First name", type: "text", autoComplete: "given-name" },
  lastName: { label: "Last name", type: "text", autoComplete: "family-name" },
  email: { label: "Email", type: "email", autoComplete: "email" },
  password: {
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    hint: "8 to 72 characters, with at least one letter and one number.",
  },
};

const EMPTY: SignUpValues = { firstName: "", lastName: "", email: "", password: "" };

const inputClass =
  "mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 aria-invalid:border-red-700";

export function SignUpPage() {
  const [values, setValues] = useState<SignUpValues>(EMPTY);
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const mutation = useMutation({
    mutationFn: signUp,
    onError: (error) => {
      const fieldErrors = error instanceof ApiError ? toFieldErrors(error.errors) : {};
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstInvalid(fieldErrors);
      } else {
        setFormError("We could not create your account. Check your connection and try again.");
      }
    },
  });

  useEffect(() => {
    if (mutation.isSuccess) successRef.current?.focus();
  }, [mutation.isSuccess]);

  function focusFirstInvalid(found: SignUpErrors) {
    const first = SIGN_UP_FIELDS.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    setFormError(null);
    const found = validateSignUp(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid(found);
      return;
    }
    mutation.mutate(values);
  }

  if (mutation.isSuccess) {
    return (
      <section aria-labelledby="sign-up-success-title">
        <h1
          id="sign-up-success-title"
          ref={successRef}
          tabIndex={-1}
          className="text-2xl font-semibold text-balance outline-none"
        >
          Check your email
        </h1>
        <p role="status" className="mt-3 text-slate-700">
          {mutation.data.message} The link was sent to{" "}
          <strong className="break-all">{values.email.trim()}</strong> and expires in 24 hours.
        </p>
        <p className="mt-6 text-sm text-slate-700">
          <Link to="/auth/sign-in" className="font-medium underline underline-offset-2">
            Back to sign in
          </Link>
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="sign-up-title">
      <h1 id="sign-up-title" className="text-2xl font-semibold text-balance">
        Create your account
      </h1>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        {SIGN_UP_FIELDS.map((field) => {
          const meta = FIELD_META[field];
          const error = errors[field];
          const hintId = meta.hint ? `${field}-hint` : undefined;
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
                aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
                className={`${inputClass} ${error ? "border-red-700" : "border-slate-400"}`}
              />
              {meta.hint && (
                <p id={hintId} className="mt-1 text-sm text-slate-600">
                  {meta.hint}
                </p>
              )}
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
          className="w-full rounded-lg bg-powder-blue px-4 py-2.5 font-medium text-slate-900 hover:bg-pale-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {mutation.isPending ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-sm text-slate-700">
        Already have an account?{" "}
        <Link to="/auth/sign-in" className="font-medium underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </section>
  );
}
