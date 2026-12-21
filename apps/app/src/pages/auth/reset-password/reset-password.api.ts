import { apiFetch } from "../../../lib/api.ts";

export type ResetPasswordInput = {
  token: string;
  password: string;
  passwordConfirmation: string;
};

/** The token travels only in the body, never in the query string. Resolves empty (204). */
export function resetPassword(input: ResetPasswordInput): Promise<void> {
  return apiFetch<void>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
