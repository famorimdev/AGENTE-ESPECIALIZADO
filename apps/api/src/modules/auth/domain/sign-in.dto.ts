import { normalizeEmail } from "../../shared/domain/normalize-email.js";
import { EMAIL_MAX_LENGTH, type FieldError, type ParseResult } from "./sign-up.dto.js";

export type SignInInput = {
  /** Normalized (trimmed, lower-cased). */
  email: string;
  password: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/**
 * Shape check only: wrong credentials are never explained here. The password is not
 * policy-checked (a policy change must not lock people out) and never echoed in errors.
 */
export function parseSignIn(body: unknown): ParseResult<SignInInput> {
  const data = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  const email = typeof data.email === "string" ? normalizeEmail(data.email) : "";
  if (!email) errors.push({ field: "email", message: "Email is required." });
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.push({ field: "email", message: "Enter a valid email address." });
  }

  const password = typeof data.password === "string" ? data.password : "";
  if (!password) errors.push({ field: "password", message: "Password is required." });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { email, password } };
}
