import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { ReceiptText } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { formatMinorExact } from "@/modules/shared/lib/solution-insights/model";
import { billingDocumentsSchema,billingSourcesSchema } from "@/modules/client/data/billing/list-model";
import { IssueDocumentForm } from "./issue-document-form";
export async function CommercialDocuments({
  locale,
  organizationId,
  query,
  page,
  sourcePage,
  financialFilters,
}: {
  locale: Locale;
  organizationId: string;
  query: string;
  page: number;
  sourcePage: number;
  financialFilters: { type: string; statut: string; page: string };
}) {
  const fr = locale === "fr",
    client = await getSupabaseServerClient();
  const results = await Promise.allSettled([
    client.rpc("list_client_commercial_documents_v1", { p_organization_id: organizationId, p_query: query, p_page: page }),
    client.rpc("list_client_billable_sources_v1", { p_organization_id: organizationId, p_query: query, p_page: sourcePage }),
  ]);
  const [docs, sources] = results.map((result) => (result.status === "fulfilled" ? result.value : { data: null, error: { code: "UNAVAILABLE", message: "unavailable" } }));
  const parsedDocs = billingDocumentsSchema.safeParse(docs.data),
    parsedSources = billingSourcesSchema.safeParse(sources.data);
  const href = (nextPage: number, nextSourcePage: number) =>
    `?${new URLSearchParams({ organizationId, billingQuery: query, billingPage: String(nextPage), sourcePage: String(nextSourcePage), ...financialFilters })}#documents-commerciaux`;
  const documentHref = (id: string) => `/api/client/billing/documents/${id}?locale=${locale}`;
  const mfaHref = `/${locale}/securite/compte?${new URLSearchParams({ organizationId, next: `/${locale}/client/finances?organizationId=${organizationId}#documents-commerciaux` })}`;
  const date = casablancaDateFormat(fr ? "fr-MA" : "ar-MA", { dateStyle: "medium" });
  // Nothing issued, nothing to issue and no search running: one sentence replaces the empty search and lists.
  const nothing = !query && parsedDocs.success && parsedDocs.data.total === 0 && parsedSources.success && parsedSources.data.sources.length === 0;
  return (
    <section id="documents-commerciaux" className="client-card" aria-labelledby="billing-documents-title">
      <WorkspaceHeading id="billing-documents-title" Icon={ReceiptText} title={fr ? "Factures et avoirs d’abonnement" : "فواتير الاشتراك والإشعارات الدائنة"} detail={nothing ? (fr ? "Aucune facture pour le moment. Elle apparaît ici après chaque paiement confirmé." : "لا فاتورة بعد. تظهر هنا بعد كل دفعة مؤكدة.") : fr ? "Vos factures et avoirs, à télécharger en français ou en arabe." : "فواتيركم وإشعاراتكم الدائنة، للتحميل بالفرنسية أو العربية."} />
      {nothing ? null : <form method="get" className="client-fi-filters">
        <input type="hidden" name="organizationId" value={organizationId} />
        {Object.entries(financialFilters).map(([name, value]) => (
          <input type="hidden" name={name} value={value} key={name} />
        ))}
        <label>
          {fr ? "Numéro du document ou référence du paiement" : "رقم المستند أو مرجع الدفع"}
          <input name="billingQuery" maxLength={200} defaultValue={query} />
        </label>
        <button type="submit" className="client-rq-open">
          {fr ? "Rechercher" : "بحث"}
        </button>
      </form>}
      {docs.error || !parsedDocs.success ? (
        <p role="alert">
          {docs.error?.code === "42501"
            ? fr
              ? "Votre rôle ne permet pas de consulter les documents commerciaux de cette organisation."
              : "دوركم لا يسمح بعرض المستندات التجارية لهذه المنظمة."
            : fr
              ? "Les documents commerciaux sont momentanément indisponibles. Réessayez."
              : "المستندات التجارية غير متاحة مؤقتاً. حاولوا مجدداً."}
        </p>
      ) : (
        <>
          {parsedDocs.data.total ? <p className="client-rq-note">{parsedDocs.data.total} {fr ? (parsedDocs.data.total === 1 ? "document" : "documents") : "مستند"}</p> : null}
          {parsedDocs.data.documents.length ? (
            <table className="client-rq-table client-fi-docs" role="table">
              <caption className="sr-only">{fr ? "Documents commerciaux émis pour l’organisation sélectionnée" : "المستندات التجارية الصادرة للمنظمة المختارة"}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  {(fr ? ["Numéro et nature", "Émission", "Total TTC", "Document"] : ["الرقم والنوع", "الإصدار", "الإجمالي شاملاً الضريبة", "المستند"]).map((label) => (
                    <th key={label} role="columnheader" scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {parsedDocs.data.documents.slice(0, 20).map((doc) => (
                  <tr role="row" key={doc.id}>
                    <td role="cell">
                      <strong dir="ltr">{doc.document_number}</strong>
                      <span className="block">{doc.kind === "INVOICE" ? (fr ? "Facture" : "فاتورة") : fr ? "Avoir" : "إشعار دائن"}</span>
                    </td>
                    <td role="cell">
                      <time dateTime={doc.issued_on}>{date.format(new Date(`${doc.issued_on}T12:00:00Z`))}</time>
                    </td>
                    <td role="cell">{formatMinorExact(doc.total_minor, doc.currency, locale)}</td>
                    <td role="cell">
                      {doc.render_status === "READY" ? (
                        <div className="client-dc-pages">
                          <a href={`/api/client/billing/documents/${doc.id}?locale=fr`} className="client-rq-open" lang="fr">
                            PDF français
                          </a>
                          <a href={`/api/client/billing/documents/${doc.id}?locale=ar`} className="client-rq-open" lang="ar">
                            PDF العربية
                          </a>
                        </div>
                      ) : (
                        <>
                          <span>{fr ? "Préparation des PDF français et arabe en cours" : "جارٍ إعداد نسختي PDF الفرنسية والعربية"}</span>
                          <a href={documentHref(doc.id)} className="client-rq-open">
                            {fr ? "Vérifier la disponibilité" : "التحقق من التوفر"}
                          </a>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {!parsedDocs.data.documents.length && !nothing ? <p>{fr ? "Aucun document commercial émis pour ces critères." : "لم يصدر أي مستند تجاري مطابق لهذه المعايير."}</p> : null}
          {page > 1 || parsedDocs.data.documents.length > 20 ? (
            <nav className="workspace-pager" aria-label={fr ? "Pages des documents commerciaux" : "صفحات المستندات التجارية"}>
              {page > 1 ? (
                <Link className="client-rq-open" href={href(page - 1, sourcePage)}>
                  {fr ? "Précédent" : "السابق"}
                </Link>
              ) : null}
              {parsedDocs.data.documents.length > 20 ? (
                <Link className="client-rq-open" href={href(page + 1, sourcePage)}>
                  {fr ? "Suivant" : "التالي"}
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
      {nothing ? null : <h3>{fr ? "Paiements confirmés et documents à émettre" : "الدفعات المؤكدة والمستندات التي يمكن إصدارها"}</h3>}
      {sources.error || !parsedSources.success ? (
        <p role="alert">
          {sources.error?.code === "42501"
            ? fr
              ? "Votre rôle ne permet pas de consulter les sources de facturation de cette organisation."
              : "دوركم لا يسمح بعرض مصادر الفوترة لهذه المنظمة."
            : fr
              ? "Les sources de facturation sont momentanément indisponibles. Réessayez."
              : "مصادر الفوترة غير متاحة مؤقتاً. حاولوا مجدداً."}
        </p>
      ) : (
        <>
          {parsedSources.data.requires_mfa && parsedSources.data.may_issue ? (
            <Link href={mfaHref} className="client-ghost-link justify-self-start">
              {fr ? "Vérifier mon second facteur pour émettre un document" : "التحقق من العامل الثاني لإصدار مستند"}
            </Link>
          ) : null}
          {!parsedSources.data.sources.length && !nothing ? <p>{fr ? "Aucun paiement confirmé ne correspond à ces critères." : "لا توجد دفعات مؤكدة مطابقة لهذه المعايير."}</p> : null}
          <ul className="ws-cards" data-wide="true">
            {parsedSources.data.sources.slice(0, 20).map((source) => (
              <li key={source.payment_event_id} >
                <div>
                  <strong>{source.payment_reference}</strong> · {formatMinorExact(source.amount_minor, source.currency, locale)} ·{" "}
                  <time dateTime={source.paid_at}>{date.format(new Date(source.paid_at))}</time>
                </div>
                {source.gateway === "DEMO" ? (
                  <p>{fr ? "Simulation : aucun document fiscal ne peut être émis." : "محاكاة: لا يمكن إصدار مستند ضريبي."}</p>
                ) : source.invoice_id ? (
                  <a href={documentHref(source.invoice_id)} className="client-rq-open">
                    {fr ? "Consulter la facture associée" : "عرض الفاتورة المرتبطة"}
                  </a>
                ) : parsedSources.data.may_issue ? (
                  <IssueDocumentForm locale={locale} organizationId={organizationId} paymentEventId={source.payment_event_id} idempotencyKey={randomUUID()} />
                ) : (
                  <p>{fr ? "L’émission nécessite le rôle propriétaire, administrateur ou comptable Client." : "يتطلب الإصدار دور مالك العميل أو مديره أو محاسبه."}</p>
                )}
                {source.adjustments.map((adjustment) => (
                  <div key={adjustment.id} className="border-t pt-3 grid gap-2">
                    <p>
                      {adjustment.event_type === "REFUND_SUCCEEDED" ? (fr ? "Remboursement confirmé" : "استرداد مؤكد") : fr ? "Annulation confirmée du paiement" : "إلغاء مؤكد للدفع"} ·{" "}
                      {formatMinorExact(adjustment.amount_minor, adjustment.currency, locale)}
                    </p>
                    {adjustment.credit_note_id ? (
                      <a href={documentHref(adjustment.credit_note_id)} className="client-rq-open">
                        {fr ? "Consulter l’avoir associé" : "عرض الإشعار الدائن المرتبط"}
                      </a>
                    ) : source.gateway !== "DEMO" && parsedSources.data.may_issue ? (
                      <IssueDocumentForm locale={locale} organizationId={organizationId} paymentEventId={source.payment_event_id} adjustmentId={adjustment.id} idempotencyKey={randomUUID()} />
                    ) : null}
                  </div>
                ))}
              </li>
            ))}
          </ul>
          {sourcePage > 1 || parsedSources.data.sources.length > 20 ? (
            <nav className="workspace-pager" aria-label={fr ? "Pages des paiements facturables" : "صفحات الدفعات القابلة للفوترة"}>
              {sourcePage > 1 ? (
                <Link className="client-rq-open" href={href(page, sourcePage - 1)}>
                  {fr ? "Précédent" : "السابق"}
                </Link>
              ) : null}
              {parsedSources.data.sources.length > 20 ? (
                <Link className="client-rq-open" href={href(page, sourcePage + 1)}>
                  {fr ? "Suivant" : "التالي"}
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
