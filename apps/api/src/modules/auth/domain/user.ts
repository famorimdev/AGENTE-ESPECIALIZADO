export type UserRecord = {
  id: string;
  email: string;
  emailConfirmedAt: Date | null;
};

export type ConfirmedUser = { id: string; firstName: string; lastName: string; email: string };

export type UserCredentials = ConfirmedUser & {
  passwordHash: string;
  emailConfirmedAt: Date | null;
};

export type NewUser = {
  firstName: string;
  lastName: string;
  /** Already normalized (see normalizeEmail). */
  email: string;
  passwordHash: string;
};

/** Port: persistence of user accounts. */
export abstract class UserRepository {
  /** Returns null when the email is already registered (the unique index decides, so races are safe). */
  abstract create(user: NewUser): Promise<UserRecord | null>;

  abstract findByEmail(email: string): Promise<UserRecord | null>;

  /** Sign-in lookup (case-insensitive). The only read that exposes the password hash. */
  abstract findCredentialsByEmail(email: string): Promise<UserCredentials | null>;

  /**
   * Sets email_confirmed_at when still null (idempotent: an already confirmed account keeps
   * its original timestamp) and returns the user, or null when it no longer exists.
   */
  abstract confirmEmail(userId: string, now: Date): Promise<ConfirmedUser | null>;
}
