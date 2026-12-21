import { apiFetch } from "../../../lib/api.ts";
import type { SignUpValues } from "./sign-up.schema.ts";

export function signUp(values: SignUpValues): Promise<{ message: string }> {
  return apiFetch("/auth/sign-up", {
    method: "POST",
    body: JSON.stringify({ ...values, email: values.email.trim() }),
  });
}
