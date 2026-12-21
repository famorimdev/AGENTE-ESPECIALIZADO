import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "../../../lib/api.ts";
import { resetPassword } from "./reset-password.api.ts";
import {
  RESET_FIELDS,
  passwordPolicy,
  validateReset,
  type ResetErrors,
  type ResetField,
  type ResetValues,
} from "./reset-password.schema.ts";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
const inputClass = `mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 ${focusRing}`;

const FIELD_LABELS: Record<ResetField, string> = {
  password: "New password",
  passwordConfirmation: "Confirm password",
};

const EMPTY: ResetValues = { password: "", passwordConfirmation: "" };

/** Navigation state read by the sign-in page (spec 006) to show the "password changed" notice. */
export const PASSWORD_CHANGED_STATE = { passwordChanged: true } as const;

function InvalidLink() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section aria-labelledby="reset-invalid-title">
      <h1
        id="reset-invalid-title"
        ref={ref}
        tabIndex={-1}
        className="text-2xl font-semibold text-balance outline-none"
      >
        Link invalid or expired
      </h1>
      <p role="alert" className="mt-3 text-slate-700">
        This link is invalid or has expired.
      </p>
      <Link
        to="/auth/forgot-password"
        className={`mt-6 inline-block rounded text-sm font-medium text-slate-800 underline underline-offset-4 ${focusRing}`}
      >
        Request a new link
      </Link>
    </section>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Captured once: the token leaves the URL right after load but stays in component state.
  const [token] = useState(() => params.get("token")?.trim() ?? "");
  const [values, setValues] = useState<ResetValues>(EMPTY);
  const [errors, setErrors] = useState<ResetErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(token === "");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (location.search) navigate(location.pathname, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const mutation = useMutation({
    mutationFn: resetPassword,
    onSuccess: () => navigate("/auth/sign-in", { replace: true, state: PASSWORD_CHANGED_STATE }),
    onError: (error) => {
      if (error instanceof ApiError && error.code === "INVALID_TOKEN") {
        setLinkInvalid(true);
        return;
      }
      const fieldErrors: ResetErrors = {};
      if (error instanceof ApiError) {
        for (const { field, message } of error.errors) {
          if ((RESET_FIELDS as readonly string[]).includes(field)) {
            fieldErrors[field as ResetField] ??= message;
          }
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstInvalid(fieldErrors);
      } else {
        setFormError("We could not change your password. Check your connection and try again.");
      }
    },
  });

  function focusFirstInvalid(found: ResetErrors) {
    const first = RESET_FIELDS.find((field) => found[field]);
    if (first) formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    setFormError(null);
    const found = validateReset(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid(found);
      return;
    }
    mutation.mutate({ token, ...values });
  }

  if (linkInvalid) return <InvalidLink />;

  const policy = passwordPolicy(values.password);

  return (
    <section aria-labelledby="reset-title">
      <h1 id="reset-title" className="text-2xl font-semibold text-balance">
        Reset password
      </h1>
      <p className="mt-2 text-slate-700">Choose a new password for your account.</p>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        {RESET_FIELDS.map((field) => {
          const error = errors[field];
          const hintId = field === "password" ? "password-policy" : undefined;
          const errorId = error ? `${field}-error` : undefined;
          return (
            <div key={field}>
              <label htmlFor={field} className="block text-sm font-medium text-slate-800">
                {FIELD_LABELS[field]}
              </label>
              <input
                id={field}
                name={field}
                type="password"
                autoComplete="new-password"
                value={values[field]}
                onChange={(event) => setValues({ ...values, [field]: event.target.value })}
                aria-invalid={error ? true : undefined}
                aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
                className={`${inputClass} ${error ? "border-red-700" : "border-slate-400"}`}
              />
              {field === "password" && (
                <ul id="password-policy" className="mt-1 space-y-0.5 text-sm text-slate-600">
                  {policy.map((rule) => (
                    <li key={rule.id} className={rule.met ? "text-green-800" : undefined}>
                      <span aria-hidden="true">{rule.met ? "✓" : "•"}</span> {rule.label}
                      <span className="sr-only">{rule.met ? " (met)" : " (not met)"}</span>
                    </li>
                  ))}
                </ul>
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
          className={`w-full rounded-lg bg-powder-blue px-4 py-2.5 font-medium text-slate-900 hover:bg-pale-sky disabled:cursor-not-allowed disabled:opacity-70 ${focusRing}`}
        >
          {mutation.isPending ? "Changing password…" : "Change password"}
        </button>
      </form>
    </section>
  );
}
