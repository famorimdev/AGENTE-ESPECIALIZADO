import { ApiError, apiFetch } from "../../lib/api.ts";

export type SessionUser = { id: string; firstName: string; lastName: string; email: string };

export const SESSION_QUERY_KEY = ["session"] as const;

/** Resolves the signed-in user, or null when there is no valid session (401). */
export async function fetchSession(): Promise<SessionUser | null> {
  try {
    return await apiFetch<SessionUser>("/auth/session");
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) return null;
    throw error;
  }
}

export function signOut(): Promise<void> {
  return apiFetch<void>("/auth/sign-out", { method: "POST" });
}
