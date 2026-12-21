export class InvalidResetTokenError extends Error {
  readonly code = "INVALID_TOKEN";
  constructor() {
    // Never reveals why: unknown, expired, used, mistyped or unconfirmed account.
    super("This link is invalid or has expired.");
    this.name = "InvalidResetTokenError";
  }
}
