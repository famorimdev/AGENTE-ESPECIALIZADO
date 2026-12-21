import { useSession } from "../features/session/session-provider.tsx";

export function HomePage() {
  const { user } = useSession();
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold sm:text-3xl">
        Welcome{user ? `, ${user.firstName} ${user.lastName}` : ""}
      </h1>
      <p className="mt-2 text-slate-600">You are signed in.</p>
    </main>
  );
}
