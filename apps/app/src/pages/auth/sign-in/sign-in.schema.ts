import type { FieldError } from "../../../lib/api.ts";
import { EMAIL_MAX_LENGTH, type SignUpValues } from "../sign-up/sign-up.schema.ts";

export const SIGN_IN_FIELDS = ["email", "password"] as const;
export type SignInField = (typeof SIGN_IN_FIELDS)[number];
export type SignInErrors = Partial<Record<SignInField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Shape only: the password policy is not enforced at sign-in, the API decides credentials. */
export function validateSignIn(values: Pick<SignUpValues, "email" | "password">): SignInErrors {
  const errors: SignInErrors = {};
  const email = values.email.trim();
  if (!email) errors.email = "Email is required.";
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!values.password) errors.password = "Password is required.";
  return errors;
}

export function toSignInFieldErrors(errors: FieldError[]): SignInErrors {
  const result: SignInErrors = {};
  for (const { field, message } of errors) {
    if ((SIGN_IN_FIELDS as readonly string[]).includes(field)) {
      result[field as SignInField] ??= message;
    }
  }
  return result;
}
