import { apiFetch } from "../../../lib/api.ts";
import type { SessionUser } from "../../../features/session/session.api.ts";

export function confirmAccount(token: string): Promise<SessionUser> {
  return apiFetch<SessionUser>("/auth/confirm-account", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
