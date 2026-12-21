import type { PasswordViolation } from "../domain/password-policy.js";

/** Single source of the user-facing password policy messages (sign-up and reset-password). */
export const PASSWORD_MESSAGES: Record<PasswordViolation, string> = {
  TOO_SHORT: "Password must have at least 8 characters.",
  TOO_LONG: "Password must have at most 72 characters.",
  MISSING_LETTER: "Password must contain at least one letter.",
  MISSING_NUMBER: "Password must contain at least one number.",
};
