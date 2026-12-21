import { invalidTokenException } from "../../shared/interface/invalid-token.exception.js";

export const MAX_TOKEN_LENGTH = 512;

/** Missing, malformed or over-long tokens are reported as INVALID_TOKEN (same as an unknown one). */
export function parseConfirmAccountToken(body: unknown): string {
  const token = (body as { token?: unknown } | null)?.token;
  if (typeof token !== "string" || token === "" || token.length > MAX_TOKEN_LENGTH) {
    throw invalidTokenException();
  }
  return token;
}
