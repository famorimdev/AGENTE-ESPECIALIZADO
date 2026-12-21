import { apiFetch } from "../../../lib/api.ts";
import type { SessionUser } from "../../../features/session/session.api.ts";

export type SignInValues = { email: string; password: string };

export function signIn(values: SignInValues): Promise<SessionUser> {
  return apiFetch<SessionUser>("/auth/sign-in", {
    method: "POST",
    body: JSON.stringify({ email: values.email.trim(), password: values.password }),
  });
}
