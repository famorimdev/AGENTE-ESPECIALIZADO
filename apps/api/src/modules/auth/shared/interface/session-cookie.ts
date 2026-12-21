import type { CookieOptions, HttpRequest, HttpResponse } from "./http.js";

export const SESSION_COOKIE = "session";

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function readSessionToken(request: HttpRequest): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== SESSION_COOKIE) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(raw) || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function setSessionCookie(response: HttpResponse, token: string, expiresAt: Date): void {
  response.cookie(SESSION_COOKIE, token, { ...baseOptions(), expires: expiresAt });
}

export function clearSessionCookie(response: HttpResponse): void {
  response.clearCookie(SESSION_COOKIE, baseOptions());
}
