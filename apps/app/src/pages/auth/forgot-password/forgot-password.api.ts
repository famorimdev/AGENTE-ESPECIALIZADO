import { apiFetch } from "../../../lib/api.ts";

export type ForgotPasswordResponse = { message: string };

export function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  return apiFetch<ForgotPasswordResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
