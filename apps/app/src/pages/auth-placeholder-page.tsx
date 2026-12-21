/** Placeholder until the dedicated spec implements the real screen. */
export function AuthPlaceholderPage({ title }: { title: string }) {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">This page is coming soon.</p>
    </section>
  );
}
