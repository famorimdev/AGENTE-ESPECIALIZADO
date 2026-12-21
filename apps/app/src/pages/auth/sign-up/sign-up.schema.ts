import type { FieldError } from "../../../lib/api.ts";

/** Mirrors the API policy (apps/api password-policy.ts and sign-up.dto.ts); the API stays the source of truth. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const NAME_MAX_LENGTH = 80;
export const EMAIL_MAX_LENGTH = 254;

export const SIGN_UP_FIELDS = ["firstName", "lastName", "email", "password"] as const;
export type SignUpField = (typeof SIGN_UP_FIELDS)[number];
export type SignUpValues = Record<SignUpField, string>;
export type SignUpErrors = Partial<Record<SignUpField, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

function nameError(label: string, raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return `${label} is required.`;
  if (value.length > NAME_MAX_LENGTH) {
    return `${label} must have at most ${NAME_MAX_LENGTH} characters.`;
  }
}

function passwordError(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must have at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_LENGTH) {
    return `Password must have at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/\p{L}/u.test(password)) return "Password must contain at least one letter.";
  if (!/\p{N}/u.test(password)) return "Password must contain at least one number.";
}

export function validateSignUp(values: SignUpValues): SignUpErrors {
  const email = values.email.trim();
  const errors: SignUpErrors = {
    firstName: nameError("First name", values.firstName),
    lastName: nameError("Last name", values.lastName),
    email: !email
      ? "Email is required."
      : email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)
        ? "Enter a valid email address."
        : undefined,
    password: passwordError(values.password),
  };
  for (const field of SIGN_UP_FIELDS) if (!errors[field]) delete errors[field];
  return errors;
}

/** Keeps the first message per known field from a 400 VALIDATION_ERROR response. */
export function toFieldErrors(errors: FieldError[]): SignUpErrors {
  const result: SignUpErrors = {};
  for (const { field, message } of errors) {
    if ((SIGN_UP_FIELDS as readonly string[]).includes(field)) {
      result[field as SignUpField] ??= message;
    }
  }
  return result;
}
