import { Navigate, Outlet } from "react-router";
import { FullscreenStatus } from "../components/fullscreen-status.tsx";
import { SessionError } from "../components/session-error.tsx";
import { useSession } from "../features/session/session-provider.tsx";
import { useSignOut } from "../features/session/use-sign-out.ts";

/** Private area (/app/*): people without a session are sent to /auth/sign-in. */
export function AppLayout() {
  const session = useSession();
  const signOut = useSignOut();
  if (session.status === "loading") return <FullscreenStatus>Loading…</FullscreenStatus>;
  if (session.status === "error") return <SessionError onRetry={session.retry} />;
  if (session.status === "unauthenticated") return <Navigate to="/auth/sign-in" replace />;

  return (
    <div className="min-h-screen">
      <header className="border-b border-powder-petal bg-parchment">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="text-sm font-semibold tracking-wide text-slate-700">Agenteia</span>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:inline">{session.user.email}</span>
            <button
              type="button"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              className="rounded-lg bg-alice-blue px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-pale-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 disabled:opacity-60"
            >
              Sign out
            </button>
          </div>
        </div>
        {signOut.isError && (
          <p role="alert" className="bg-soft-blush px-4 py-2 text-center text-sm text-slate-800">
            Could not sign out. Please try again.
          </p>
        )}
      </header>
      <Outlet />
    </div>
  );
}
