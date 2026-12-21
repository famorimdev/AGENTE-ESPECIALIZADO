export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid email or password.");
    this.name = "InvalidCredentialsError";
  }
}

export class EmailNotConfirmedError extends Error {
  constructor() {
    super("Confirm your email before signing in.");
    this.name = "EmailNotConfirmedError";
  }
}
