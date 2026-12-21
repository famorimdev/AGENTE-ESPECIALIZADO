import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { SESSION_QUERY_KEY } from "../../../features/session/session.api.ts";
import { ApiError } from "../../../lib/api.ts";
import { confirmAccount } from "./confirm-account.api.ts";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";
const linkClass = `rounded text-sm font-medium text-slate-800 underline underline-offset-4 ${focusRing}`;

const INVALID_MESSAGE = "This link is invalid or has expired.";
const NETWORK_MESSAGE = "We could not reach the server. Please try again.";

export function ConfirmAccountPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Captured once: the token leaves the URL right after use but a retry still needs it.
  const [token] = useState(() => searchParams.get("token")?.trim() || null);
  const started = useRef(false);

  const mutation = useMutation({
    mutationFn: confirmAccount,
    onSuccess: (user) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      void navigate("/app", { replace: true });
    },
  });
  const { mutate } = mutation;

  useEffect(() => {
    // The ref (not state) survives the StrictMode double effect, so the token is sent once.
    if (!token || started.current) return;
    started.current = true;
    mutate(token);
    // Single-use token: take it out of the address bar and history.
    setSearchParams({}, { replace: true });
  }, [token, mutate, setSearchParams]);

  const error = mutation.error;
  const isNetworkError = error instanceof ApiError && error.code === "NETWORK_ERROR";
  const failed = !token || mutation.isError;

  if (failed) {
    return (
      <section aria-labelledby="confirm-title">
        <h1 id="confirm-title" className="text-2xl font-semibold">
          Could not confirm your account
        </h1>
        <p role="alert" className="mt-2 text-slate-700">
          {isNetworkError ? NETWORK_MESSAGE : INVALID_MESSAGE}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          {isNetworkError && token ? (
            <button
              type="button"
              onClick={() => mutation.mutate(token)}
              className={`rounded-lg bg-powder-blue px-4 py-2 font-medium text-slate-900 hover:bg-pale-sky ${focusRing}`}
            >
              Try again
            </button>
          ) : null}
          <Link to="/auth/sign-in" className={linkClass}>
            Sign in
          </Link>
          <Link to="/auth/sign-up" className={linkClass}>
            Create account
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="confirm-title" aria-busy="true">
      <h1 id="confirm-title" className="text-2xl font-semibold">
        Confirm account
      </h1>
      <p role="status" aria-live="polite" className="mt-2 text-slate-700">
        Confirming your account…
      </p>
    </section>
  );
}
