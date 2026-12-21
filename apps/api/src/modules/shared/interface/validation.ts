export type FieldError = { field: string; message: string };

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

export const EMAIL_MAX_LENGTH = 254;

/** Strict email shape used by sign-up and sign-in. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** Looser email shape used by forgot-password (kept as-is: unifying would change behavior). */
export const LENIENT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
