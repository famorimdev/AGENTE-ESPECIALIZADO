export function SessionError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">We could not check your session</h1>
      <p className="text-slate-600">Check your connection and try again.</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-powder-blue px-4 py-2 font-medium text-slate-900 hover:bg-pale-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
      >
        Try again
      </button>
    </main>
  );
}
