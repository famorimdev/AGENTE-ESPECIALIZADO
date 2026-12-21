import type { ReactNode } from "react";

export function FullscreenStatus({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6" role="status">
      <p className="text-slate-600">{children}</p>
    </main>
  );
}
