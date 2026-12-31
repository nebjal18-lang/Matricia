import Link from "@/modules/shared/ui/intent-link";
import { FileText,LockKeyhole,Search } from "lucide-react";
import type { ProviderDocument } from "@/modules/provider/data/qualification/model";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const QUALIFICATION_KIND = /LEGAL|FISCAL|INSURANCE|CERTIFICATION|LICENSE|ACCREDITATION|QUALIF|COMPLIANCE|IDENTITY/iu;
/** Days before the expiry date from which the file is worth renewing. */
const RENEW_WITHIN_DAYS = 60;

function documentTone(status: string): "mint" | "peach" | "coral" | "violet" {
  if (status === "VERIFIED" || status === "APPROVED" || status === "ACTIVE") return "mint";
  if (status === "EXPIRED" || status === "INVALID" || status === "REJECTED") return "coral";
  return "violet";
}

/** Whether the document is past its date, close to it, or neither. Days compare as calendar dates. */
export function renewalState(expiresOn: string | null, today: string): "expired" | "soon" | null {
  if (!expiresOn) return null;
  if (expiresOn < today) return "expired";
  return (Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000 <= RENEW_WITHIN_DAYS ? "soon" : null;
}

export function ProviderDocumentsBoard({ locale, query, documents = [], today, search = "", view = "all", page = 1, hasMore = false }: {
  locale: Locale;
  query: string;
  documents?: readonly ProviderDocument[];
  /** Casablanca calendar date (YYYY-MM-DD). */
  today: string;
  search?: string;
  view?: "all" | "qualification";
  page?: number | undefined;
  hasMore?: boolean | undefined;
}) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const c = providerCopy(locale);
  const path = `/${locale}/sous-traitant/documents`;
  const replaceHref = `/${locale}/sous-traitant/qualification${query}#documents`;
  const params = new URLSearchParams(query.replace(/^\?/u, ""));
  const organizationId = params.get("organizationId");
  const needle = search.trim().toLocaleLowerCase();
  const withFilters = (next: "all" | "qualification", keepSearch = true) => {
    const target = new URLSearchParams(organizationId ? { organizationId } : {});
    if (next !== "all") target.set("vue", next);
    if (keepSearch && search.trim()) target.set("q", search.trim());
    const text = target.toString();
    return text ? `?${text}` : "";
  };
  const rows = documents.filter((document) => (view !== "qualification" || QUALIFICATION_KIND.test(document.kind))
    && (!needle || `${providerDocumentLabel(document.code, locale)} ${document.code} ${document.kind} ${document.status}`.toLocaleLowerCase().includes(needle)));
  const filtered = Boolean(needle) || view !== "all";
  return (
    <main className="client-page client-stack">
      {documents.length === 0 && !filtered && page === 1 ? (
        <WorkspaceEmpty Icon={FileText} title={tr("Aucun document enregistré", "لا توجد وثيقة مسجلة")} detail={c.docsEmpty}><HashAwareLink className="client-cta" href={replaceHref}>{c.addPiece}</HashAwareLink></WorkspaceEmpty>
      ) : (
        <section className="client-card" id="docs" aria-labelledby="provider-documents-title">
          <WorkspaceHeading id="provider-documents-title" Icon={FileText} title={tr("Tous mes documents", "كل وثائقي")} detail={tr("Remplacez un document dès qu’il approche de sa date de fin.", "عوضوا الوثيقة عند اقتراب تاريخ انتهائها.")} />
          <form className="client-top-search" role="search" action={path} method="get">
            {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
            {view === "qualification" ? <input type="hidden" name="vue" value="qualification" /> : null}
            <Search className="size-4" aria-hidden />
            <label className="sr-only" htmlFor="provider-doc-search">{c.searchDoc}</label>
            <input id="provider-doc-search" name="q" defaultValue={search} placeholder={c.searchDoc} />
          </form>
          <nav className="client-tabs" aria-label={c.docsTitle}>
            <Link href={path + withFilters("all")} aria-current={view === "all" ? "page" : undefined}>{c.all}</Link>
            <Link href={path + withFilters("qualification")} aria-current={view === "qualification" ? "page" : undefined}>{c.qualification}</Link>
          </nav>
          {rows.length === 0 ? (
            <p role="status">{tr("Aucun résultat pour ces filtres.", "لا نتيجة لهذه التصفية.")} <Link href={path + withFilters("all", false)} className="client-text-link">{tr("Afficher tous mes documents", "عرض كل وثائقي")}</Link></p>
          ) : (
            <div className="client-table-wrap" role="region" aria-labelledby="provider-documents-title" tabIndex={0}>
              <table className="client-space-table">
                <thead><tr><th scope="col">{c.document}</th><th scope="col">{c.usage}</th><th scope="col">{tr("Valable jusqu’au", "صالحة إلى غاية")}</th><th scope="col">{c.status}</th><th scope="col">{c.action}</th></tr></thead>
                <tbody>
                  {rows.map((document) => {
                    const renewal = renewalState(document.expiresOn, today);
                    return (
                      <tr key={document.id}>
                        <td><Link className="client-text-link" href={`${path}/${document.id}${query}`}>{providerDocumentLabel(document.code, locale)}</Link><small className="block">{tr("Version", "النسخة")} <bdi>{document.version}</bdi></small></td>
                        <td>{getProviderStatusLabel(locale, document.kind)}</td>
                        <td>{document.expiresOn ? <><time dateTime={document.expiresOn}>{formatCivilDay(document.expiresOn, locale)}</time>{renewal ? <small className="block"><strong>{renewal === "expired" ? tr("Date dépassée : remplacez-le", "انتهت الصلاحية: عوضوها") : tr("À renouveler bientôt", "للتجديد قريبا")}</strong></small> : null}</> : tr("Sans date de fin", "بدون تاريخ انتهاء")}</td>
                        <td><span className="client-status-chip" data-tone={documentTone(document.status)}>{getProviderStatusLabel(locale, document.status)}</span>{document.status === "REJECTED" && document.rejectionReason ? <small className="block">{tr("Motif : ", "سبب الرفض: ")}{document.rejectionReason}</small> : null}</td>
                        <td>
                          <span className="ws-actions">
                            {document.scanStatus === "CLEAN" ? <a href={`/api/provider/documents/${document.id}`} className="client-ghost-link">{c.open}</a> : <span role="status">{document.scanStatus === "PENDING" ? tr("Analyse en attente", "الفحص جارٍ") : tr("Bloqué par le contrôle de sécurité", "محظور بعد الفحص الأمني")}</span>}
                            <HashAwareLink className="client-text-link" href={replaceHref}>{c.replace}</HashAwareLink>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <ProviderListPagination locale={locale} path={path} query={withFilters(view)} page={page} hasMore={hasMore} />
        </section>
      )}
      <WorkspaceDisclosure Icon={LockKeyhole} tone="mint" title={c.accessConf} detail={tr("Qui peut voir vos documents.", "من يمكنه الاطلاع على وثائقكم.")}>
        <p>{c.accessConfLead}</p>
        <p>{c.youControl}</p>
      </WorkspaceDisclosure>
    </main>
  );
}
