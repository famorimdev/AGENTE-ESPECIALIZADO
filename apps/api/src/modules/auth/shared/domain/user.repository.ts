import type { ConfirmedUser, NewUser, UserCredentials, UserRecord } from "./user.js";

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
