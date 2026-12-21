import { Button } from "@repo/ui/button";

export function App() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-center text-3xl font-semibold">Hello World</h1>
      <Button
        appName="app"
        className="rounded-lg bg-powder-blue px-4 py-2 font-medium text-slate-900 hover:bg-pale-sky focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        Say hello
      </Button>
    </main>
  );
}
