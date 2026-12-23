/**
 * Skeleton in the shape of the franchise shell (menu, top bar, title, content), so a navigation keeps the
 * page's frame instead of flashing an unrelated grey grid while the data streams in.
 */
export default function FranchiseSpaceLoading() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement de l’espace franchisé / جارٍ تحميل فضاء الامتياز</span>
      <aside className="hidden border-e bg-white p-4 lg:block" aria-hidden>
        <div className="mb-6 h-8 w-32 animate-pulse rounded-lg bg-muted" />
        <div className="space-y-3">
          {Array.from({ length: 10 }, (_, index) => <div key={index} className="h-7 animate-pulse rounded-lg bg-muted" />)}
        </div>
      </aside>
      <main className="space-y-4 px-4 py-4 sm:px-6" aria-hidden>
        <div className="h-12 animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-xl bg-muted" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }, (_, index) => <div key={index} className="h-64 animate-pulse rounded-xl bg-muted" />)}
        </div>
      </main>
    </div>
  );
}
