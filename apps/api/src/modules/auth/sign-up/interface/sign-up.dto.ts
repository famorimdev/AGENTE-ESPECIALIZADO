import { normalizeEmail } from "../../../shared/domain/normalize-email.js";
import {
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  type FieldError,
  type ParseResult,
} from "../../../shared/interface/validation.js";
import { validatePassword } from "../../shared/domain/password-policy.js";
import { PASSWORD_MESSAGES } from "../../shared/interface/password-messages.js";
import type { SignUpInput } from "../application/sign-up.use-case.js";

export const NAME_MAX_LENGTH = 80;

function parseName(field: string, label: string, raw: unknown, errors: FieldError[]): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) errors.push({ field, message: `${label} is required.` });
  else if (value.length > NAME_MAX_LENGTH) {
    errors.push({ field, message: `${label} must have at most ${NAME_MAX_LENGTH} characters.` });
  }
  return value;
}

/** Single schema for the sign-up payload. Never echoes the password back in errors. */
export function parseSignUp(body: unknown): ParseResult<SignUpInput> {
  const data = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  const firstName = parseName("firstName", "First name", data.firstName, errors);
  const lastName = parseName("lastName", "Last name", data.lastName, errors);

  const email = typeof data.email === "string" ? normalizeEmail(data.email) : "";
  if (!email) errors.push({ field: "email", message: "Email is required." });
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.push({ field: "email", message: "Enter a valid email address." });
  }

  const password = typeof data.password === "string" ? data.password : "";
  if (!password) errors.push({ field: "password", message: "Password is required." });
  else {
    for (const violation of validatePassword(password)) {
      errors.push({ field: "password", message: PASSWORD_MESSAGES[violation] });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { firstName, lastName, email, password } };
}
