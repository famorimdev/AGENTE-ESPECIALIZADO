export type PasswordChangeResult = { userId: string; firstName: string; email: string };

/** Port: the atomic password reset of spec 008. */
export abstract class PasswordChangeRepository {
  /**
   * In ONE transaction: burns the password_reset token (only if valid, unused and unexpired),
   * sets the new password hash on the confirmed account and revokes all its active sessions.
   * Returns null (nothing changed) when the token is not valid. Concurrent calls with the same
   * token race on the token row and only one wins.
   */
  abstract resetPassword(input: {
    tokenHash: string;
    passwordHash: string;
    now: Date;
  }): Promise<PasswordChangeResult | null>;
}
