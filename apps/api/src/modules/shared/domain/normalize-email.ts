/** Canonical form of an email address: trimmed and lower-cased. Apply before any lookup or insert. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
