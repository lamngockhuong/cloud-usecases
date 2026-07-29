/**
 * Placeholder for a shell surface whose real content lands in a later phase.
 *
 * Exists so the routes are real and navigable from Phase 1 — later phases fill
 * them in rather than creating them, which keeps the nav honest and means a
 * broken link never ships.
 */
export function SurfacePlaceholder({
  title,
  description,
  phase,
  comingInLabel,
}: {
  title: string;
  description: string;
  phase: number;
  comingInLabel: string;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-fd-muted-foreground">{description}</p>
      <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-fd-border px-3 py-1 text-sm text-fd-muted-foreground">
        <span aria-hidden className="size-2 rounded-full bg-state-draft" />
        {comingInLabel} {phase}
      </p>
    </main>
  );
}
