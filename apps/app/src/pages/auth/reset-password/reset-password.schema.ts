/** Mirrors the API password policy (apps/api password-policy.ts); the API stays the source of truth. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export type PolicyRule = { id: string; label: string; met: boolean };

export function passwordPolicy(password: string): PolicyRule[] {
  return [
    {
      id: "length",
      label: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
      met:
        password.length >= PASSWORD_MIN_LENGTH &&
        new TextEncoder().encode(password).length <= PASSWORD_MAX_LENGTH,
    },
    { id: "letter", label: "At least one letter", met: /\p{L}/u.test(password) },
    { id: "number", label: "At least one number", met: /\p{N}/u.test(password) },
  ];
}

export const RESET_FIELDS = ["password", "passwordConfirmation"] as const;
export type ResetField = (typeof RESET_FIELDS)[number];
export type ResetValues = Record<ResetField, string>;
export type ResetErrors = Partial<Record<ResetField, string>>;

export function validateReset(values: ResetValues): ResetErrors {
  const errors: ResetErrors = {};
  if (!values.password) errors.password = "Password is required.";
  else if (passwordPolicy(values.password).some((rule) => !rule.met)) {
    errors.password = `Password must have ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters, with at least one letter and one number.`;
  }
  if (!values.passwordConfirmation) errors.passwordConfirmation = "Confirm your password.";
  else if (values.passwordConfirmation !== values.password) {
    errors.passwordConfirmation = "Passwords do not match.";
  }
  return errors;
}
