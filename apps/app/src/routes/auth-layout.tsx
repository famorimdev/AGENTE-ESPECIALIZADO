import { Navigate, Outlet } from "react-router";
import { FullscreenStatus } from "../components/fullscreen-status.tsx";
import { SessionError } from "../components/session-error.tsx";
import { useSession } from "../features/session/session-provider.tsx";

/** Public area (/auth/*): people who already have a session are sent to /app. */
export function AuthLayout() {
  const session = useSession();
  if (session.status === "loading") return <FullscreenStatus>Loading…</FullscreenStatus>;
  if (session.status === "error") return <SessionError onRetry={session.retry} />;
  if (session.status === "authenticated") return <Navigate to="/app" replace />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-linen p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-powder-petal bg-parchment p-6 shadow-sm sm:p-8">
        <p className="mb-6 text-sm font-semibold tracking-wide text-slate-600">Agenteia</p>
        <Outlet />
      </div>
    </main>
  );
}
