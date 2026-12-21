export type UserRecord = {
  id: string;
  email: string;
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
}
