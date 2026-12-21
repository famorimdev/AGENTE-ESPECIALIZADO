import type { ActiveSession } from "../domain/session.js";

/** Minimal Express shapes used by the auth layer (no @types/express dependency). */
export type HttpRequest = {
  headers: { cookie?: string; "user-agent"?: string };
  ip?: string;
  session?: ActiveSession;
};

export type CookieOptions = {
  httpOnly?: boolean;
  sameSite?: "lax" | "strict" | "none";
  secure?: boolean;
  path?: string;
  expires?: Date;
};

export type HttpResponse = {
  cookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
};
