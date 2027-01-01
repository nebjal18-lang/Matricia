import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, FilePlus2, FileText, MessageCircle, Scale, Search, Users, FolderOpen } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { clientRequestStatusFilterGroups } from "@/modules/client/data/rfq/status-groups";
import { requestCompareHref, type RequestRow } from "@/modules/client/data/spaces/requests-view";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { FilterSelect } from "@/modules/shared/ui/filter-select";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";

const copy = {
  fr: {
    created: "Créée le",
    complete: (n: number) => (n === 0 ? "Rien à compléter" : n === 1 ? "1 demande" : `${n} demandes`),
    compare: (n: number) => (n === 0 ? "Aucune offre à comparer" : n === 1 ? "1 demande avec offres" : `${n} demandes avec offres`),
    inbox: "Ouvrir la messagerie",
    filtered: "sur les résultats affichés",
    search: "Rechercher",
    reset: "Effacer les filtres",
    noMatch: "Aucune demande ne correspond à votre recherche.",
    quote: "Des décisions plus claires pour des projets qui avancent.",
  },
  ar: {
    created: "تاريخ الإنشاء",
    complete: (n: number) => (n === 0 ? "لا شيء للاستكمال" : n === 1 ? "طلب واحد" : `${n} طلبات`),
    compare: (n: number) => (n === 0 ? "لا عروض للمقارنة" : n === 1 ? "طلب واحد بعروض" : `${n} طلبات بعروض`),
    inbox: "فتح الرسائل",
    filtered: "ضمن النتائج المعروضة",
    search: "بحث",
    reset: "مسح عوامل التصفية",
    noMatch: "لا يوجد طلب يطابق بحثكم.",
    quote: "قرارات أوضح لمشاريع تتقدم.",
  },
} as const;

function Go() {
  return <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />;
}

export function RequestsBoard({ locale, query, compareHref, rows, searchQuery, statusFilter, partial = false }: {
  locale: Locale;
  query: string;
  /** Overrides the comparison target; by default the first request that has offers. */
  compareHref?: string;
  searchQuery?: string;
  statusFilter?: string;
  /** The rows are one page or a filtered part of the requests: counters say so. */
  partial?: boolean;
  rows: RequestRow[];
  organizationName?: string | null;
}) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const messages = getClientRfqMessages(locale);
  const organizationId = new URLSearchParams(query).get("organizationId");
  const toComplete = rows.filter((row) => row.todo === "complete");
  const toCompare = rows.filter((row) => row.todo === "compare");
  const compareTarget = toCompare.length > 0 ? compareHref ?? requestCompareHref(rows, locale, query) : null;
  const filtering = Boolean(searchQuery || statusFilter);
  const scope = partial || filtering ? <small>{t.filtered}</small> : null;
  const kpis = [
    { id: "complete", title: c.toComplete, detail: t.complete(toComplete.length), scope, href: toComplete[0]?.href ?? null, tone: "coral", Icon: FileText },
    { id: "compare", title: c.offersToCompare, detail: t.compare(toCompare.length), scope, href: compareTarget, tone: "violet", Icon: Users },
    { id: "questions", title: c.questions, detail: t.inbox, scope: null, href: `/${locale}/messagerie${query}`, tone: "mint", Icon: MessageCircle },
  ];
  return (
    <main className="client-page client-rq">
      <section className="client-rq-kpis" aria-label={c.reqTitle}>
        {kpis.map(({ Icon, ...kpi }) => {
          const body = (
            <>
              <span className="client-rq-icon" data-tone={kpi.tone} aria-hidden><Icon className="size-5" /></span>
              <span><strong>{kpi.title}</strong><span>{kpi.detail}</span>{kpi.scope}</span>
            </>
          );
          return kpi.href
            ? <Link key={kpi.id} href={kpi.href} className="client-card client-rq-kpi">{body}<Go /></Link>
            : <div key={kpi.id} className="client-card client-rq-kpi">{body}</div>;
        })}
      </section>
      <div className="client-rq-layout">
        <article className="client-card client-rq-list" id="filtres">
          <WorkspaceHeading id="requests-1" Icon={FolderOpen} title={c.allRequests}><form method="get" className="client-rq-tools">
              {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
              <label className="client-rq-search">
                <Search className="size-4" aria-hidden />
                <span className="sr-only">{c.searchRequest}</span>
                <input name="q" defaultValue={searchQuery} maxLength={200} placeholder={c.searchRequest} />
              </label>
              <FilterSelect
                className="client-rq-status"
                label={c.status}
                name="statut"
                placeholder={c.allStatuses}
                defaultValue={statusFilter ?? ""}
                groups={clientRequestStatusFilterGroups(locale).map((group) => ({ id: group.id, label: group.label, options: group.statuses.map((code) => ({ value: code, label: messages.statuses[code as keyof typeof messages.statuses] ?? code })) }))}
              />
              <button type="submit" className="client-rq-open">{t.search}</button>
            </form>
          </WorkspaceHeading>
          {rows.length === 0 ? (
            <div className="client-empty-state">
              {filtering ? (
                <>
                  <p>{t.noMatch}</p>
                  <Link href={`/${locale}/client/demandes${query}`} className="client-rq-open">{t.reset}</Link>
                </>
              ) : (
                <>
                  <p>{locale === "ar" ? "لا توجد طلبات بعد. صفوا احتياجكم لتتلقوا عروض موردين موثوقين." : "Vous n’avez pas encore de demande. Décrivez votre besoin pour recevoir des offres de prestataires vérifiés."}</p>
                  <Link href={`/${locale}/client/demandes/nouvelle${query}`} className="client-cta">{locale === "ar" ? "وصف احتياج" : "Décrire un besoin"}</Link>
                </>
              )}
            </div>
          ) : (
            // Explicit roles keep the table semantics when rows turn into cards on phones.
            <table className="client-rq-table" role="table">
              <caption className="sr-only">{c.allRequests}</caption>
              <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{c.need}</th><th role="columnheader" scope="col">{c.status}</th><th role="columnheader" scope="col">{t.created}</th><th role="columnheader" scope="col">{c.nextStep}</th><th role="columnheader" scope="col"><span className="sr-only">{c.open}</span></th></tr></thead>
              <tbody role="rowgroup">
                {rows.map((row) => (
                  <tr role="row" key={row.id}>
                    <td role="cell"><div className="client-rq-need"><span className="client-rq-doc" aria-hidden><FileText className="size-4" /></span><span><strong>{row.title}</strong>{row.detail ? <small>{row.detail}</small> : null}</span></div></td>
                    <td role="cell"><span className="client-rq-chip" data-tone={row.tone}>{row.status}</span></td>
                    <td role="cell" data-label={t.created} className="client-rq-date">{row.last}</td>
                    <td role="cell" data-label={c.nextStep}>{row.next}</td>
                    <td role="cell"><Link href={row.href} className="client-rq-open">{c.open}<span className="sr-only"> : {row.title}</span><Go /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
        <aside className="client-card client-rq-compare">
          <span className="client-rq-icon" data-tone="violet" aria-hidden><Scale className="size-5" /></span>
          <h2>{c.compareOffers}</h2>
          <p>{c.compareLead}</p>
          {compareTarget
            ? <Link href={compareTarget} className="client-rq-compare-cta"><Scale className="size-4" aria-hidden />{c.compareCta}</Link>
            : <p className="client-rq-note">{locale === "ar" ? "لا توجد عروض للمقارنة بعد." : "Aucune offre à comparer pour le moment."}</p>}
          <div className="client-rq-art"><p>{t.quote}</p></div>
        </aside>
        <article className="client-card client-rq-diag">
          <span className="client-rq-icon" data-tone="violet" aria-hidden><FilePlus2 className="size-5" /></span>
          <div><h2>{c.fromDiag}</h2><p>{c.fromDiagLead}</p></div>
          <Link href={`/${locale}/client/diagnostics${query}`} className="client-rq-open">{c.usePriority}<Go /></Link>
        </article>
      </div>
    </main>
  );
}
