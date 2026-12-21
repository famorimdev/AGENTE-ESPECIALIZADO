import { EMAIL_MAX_LENGTH, LENIENT_EMAIL_PATTERN } from "../../../shared/interface/validation.js";
import { validationException } from "../../shared/interface/validation-exception.js";

/** Returns the trimmed email (normalization happens in the use-case). Throws 400 VALIDATION_ERROR. */
export function validateForgotPasswordBody(body: unknown): string {
  const email = (body as { email?: unknown } | null)?.email;
  const fail = (message: string): never => {
    throw validationException([{ field: "email", message }]);
  };
  if (typeof email !== "string" || email.trim() === "") return fail("Email is required.");
  const trimmed = email.trim();
  if (trimmed.length > EMAIL_MAX_LENGTH || !LENIENT_EMAIL_PATTERN.test(trimmed)) {
    return fail("Enter a valid email address.");
  }
  return trimmed;
}
