import type { FieldError } from "../../../shared/interface/validation.js";
import { validatePassword } from "../../shared/domain/password-policy.js";
import { PASSWORD_MESSAGES } from "../../shared/interface/password-messages.js";
import type { ResetPasswordInput } from "../application/reset-password.use-case.js";

export type ResetPasswordParse =
  | { ok: true; value: ResetPasswordInput }
  | { ok: false; reason: "INVALID_TOKEN" }
  | { ok: false; reason: "VALIDATION_ERROR"; errors: FieldError[] };

/**
 * Parses the reset payload. Field validation runs first so a failed confirmation never burns
 * the token. A missing token is reported as INVALID_TOKEN (same as an unknown one), and the
 * password is never echoed back in errors.
 */
export function parseResetPassword(body: unknown): ResetPasswordParse {
  const data = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  const password = typeof data.password === "string" ? data.password : "";
  if (!password) errors.push({ field: "password", message: "Password is required." });
  else {
    for (const violation of validatePassword(password)) {
      errors.push({ field: "password", message: PASSWORD_MESSAGES[violation] });
    }
  }

  const confirmation =
    typeof data.passwordConfirmation === "string" ? data.passwordConfirmation : "";
  if (!confirmation) {
    errors.push({ field: "passwordConfirmation", message: "Confirm your password." });
  } else if (confirmation !== password) {
    errors.push({ field: "passwordConfirmation", message: "Passwords do not match." });
  }

  if (errors.length > 0) return { ok: false, reason: "VALIDATION_ERROR", errors };

  const token = typeof data.token === "string" ? data.token.trim() : "";
  if (!token) return { ok: false, reason: "INVALID_TOKEN" };
  return { ok: true, value: { token, password } };
}
