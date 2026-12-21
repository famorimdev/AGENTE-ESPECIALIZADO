export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt silently truncates input beyond 72 bytes, so longer passwords are rejected. */
export const PASSWORD_MAX_LENGTH = 72;

export type PasswordViolation = "TOO_SHORT" | "TOO_LONG" | "MISSING_LETTER" | "MISSING_NUMBER";

/** Single source of truth for the password policy. Returns an empty array when valid. */
export function validatePassword(password: string): PasswordViolation[] {
  const violations: PasswordViolation[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) violations.push("TOO_SHORT");
  // Byte length matters for bcrypt (multi-byte characters count more than once).
  if (password.length > PASSWORD_MAX_LENGTH || Buffer.byteLength(password) > PASSWORD_MAX_LENGTH) {
    violations.push("TOO_LONG");
  }
  if (!/\p{L}/u.test(password)) violations.push("MISSING_LETTER");
  if (!/\p{N}/u.test(password)) violations.push("MISSING_NUMBER");
  return violations;
}

export function isValidPassword(password: string): boolean {
  return validatePassword(password).length === 0;
}
