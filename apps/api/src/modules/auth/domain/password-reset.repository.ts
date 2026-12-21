export type ResetCandidate = { id: string; firstName: string; email: string };

/** Port: reads/writes needed by the forgot-password flow. */
export abstract class PasswordResetRepository {
  /** Only accounts whose email ownership is proven (confirmed) are eligible. */
  abstract findConfirmedUserByEmail(normalizedEmail: string): Promise<ResetCandidate | null>;

  /** Burns every still-open password_reset token of the user (only the latest link may work). */
  abstract invalidateOpenResetTokens(userId: string, now: Date): Promise<void>;
}
