import Link from "@/modules/shared/ui/intent-link";
import { Compass,Search,SearchX } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import type { ClientSearchHit,ClientSearchKind } from "@/modules/client/data/search/workspace-search";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export function SearchResultsBoard({
  locale,
  query,
  hits,
  unavailable,
  moreResults = [],
  organizationId,
}: {
  locale: Locale;
  query: string;
  hits: readonly ClientSearchHit[];
  unavailable: readonly ClientSearchKind[];
  moreResults?: readonly { kind: ClientSearchKind; href: string; total?: number }[];
  organizationId?: string;
}) {
  const c = clientDashboardCopy[locale];
  const kindLabel: Record<ClientSearchKind, string> = {
    action: c.searchKindAction,
    request: c.searchKindRequest,
    mission: c.searchKindMission,
    contract: c.searchKindContract,
    document: c.searchKindDocument,
    message: c.searchKindMessage,
  };
  const ar = locale === "ar", ready = query.trim().length >= 2;
  return (
    <main className="client-page client-stack">
      <form role="search" method="get" action={`/${locale}/client/recherche`} className="client-card ws-search">
        {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
        <label className="sr-only" htmlFor="workspace-search">{c.searchResultsTitle}</label>
        <Search aria-hidden />
        <input id="workspace-search" name="q" type="search" defaultValue={query} minLength={2} maxLength={120} required placeholder={ar ? "طلب أو وثيقة أو عقد أو رسالة" : "Une demande, un document, un contrat, un message"} />
        <button type="submit" className="client-cta">{ar ? "بحث" : "Rechercher"}</button>
      </form>
      {unavailable.length > 0 ? <p role="status" className="client-access-note">{c.searchUnavailable}</p> : null}
      {!ready ? (
        <section className="client-card" aria-labelledby="search-places">
          <WorkspaceHeading id="search-places" Icon={Compass} title={ar ? "أو اذهبوا مباشرة" : "Ou allez directement"} detail={c.searchHint} />
          <nav className="ws-actions" aria-labelledby="search-places">
            {places.map(([path, fr, arabic]) => <Link key={path} href={`/${locale}/client/${path}${organizationId ? `?organizationId=${organizationId}` : ""}`} className="client-ghost-link">{ar ? arabic : fr}</Link>)}
          </nav>
        </section>
      ) : hits.length === 0 ? (
        <WorkspaceEmpty Icon={SearchX} title={unavailable.length ? (ar ? "لم يتم تحميل أي نتيجة من الأقسام المتاحة. أعيدوا محاولة الأقسام غير المتاحة." : "Aucun résultat n’a pu être chargé dans les rubriques disponibles. Réessayez les rubriques signalées indisponibles.") : c.searchEmpty} detail={ar ? "جربوا كلمة أقصر." : "Essayez un mot plus court ou un autre terme."} />
      ) : (
        <section className="client-card" aria-labelledby="search-hits">
          <WorkspaceHeading id="search-hits" Icon={Search} title={ar ? `نتائج: ${hits.length}` : `${hits.length} résultat${hits.length > 1 ? "s" : ""}`} />
          <ul className="client-feed">
            {hits.map((hit) => (
              <li key={hit.id}><span><strong>{hit.title}</strong><small>{hit.detail}</small></span><span className="client-status-chip" data-tone="violet">{kindLabel[hit.kind]}</span><Link href={hit.href} className="client-ghost-link">{ar ? "فتح" : "Ouvrir"}</Link></li>
            ))}
          </ul>
        </section>
      )}
      {moreResults.length ? (
        <nav aria-label={ar ? "جميع النتائج حسب القسم" : "Tous les résultats par rubrique"} className="ws-actions">
          {moreResults.map((result) => (
            <Link className="client-ghost-link" key={result.kind} href={result.href}>
              {ar ? "جميع النتائج" : "Tous les résultats"} · {kindLabel[result.kind]}
              {result.total !== undefined ? ` (${result.total})` : ""}
            </Link>
          ))}
        </nav>
      ) : null}
    </main>
  );
}

const places = [["demandes", "Demandes et devis", "الطلبات والعروض"], ["missions", "Missions", "المهام"], ["documents", "Documents", "الوثائق"], ["contrats", "Contrats", "العقود"], ["finances", "Factures", "الفواتير"], ["diagnostics", "Bilans", "التشخيصات"]] as const;
