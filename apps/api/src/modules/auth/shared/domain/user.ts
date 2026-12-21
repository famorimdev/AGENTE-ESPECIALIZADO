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
