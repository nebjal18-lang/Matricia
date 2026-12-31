import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { FileText } from "lucide-react";
import { CommercialDocuments } from "@/modules/client/screens/finances/commercial-documents";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { FinancesBoard } from "@/modules/client/screens/spaces/boards";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { formatMinorExact } from "@/modules/shared/lib/solution-insights/model";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
const entrySchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["SUBSCRIPTION", "MISSION_RECEIPT"]),
  reference: z.string(),
  amount_minor: z.string().regex(/^\d+$/u),
  currency: z.string().regex(/^[A-Z]{3}$/u),
  status: z.enum(["PENDING", "CONFIRMED", "PARTIALLY_REFUNDED", "REFUNDED", "REVERSED", "DISPUTED", "DISPUTE_LOST"]),
  occurred_at: z.string().datetime({ offset: true }),
  mission_id: z.string().uuid().nullable(),
  is_demo: z.boolean(),
  event_type: z.enum(["PAYMENT_INTENT", "PAYMENT_SUCCEEDED", "MISSION_RECEIPT", "REFUND_SUCCEEDED", "PAYMENT_REVERSED", "DISPUTE_OPENED", "DISPUTE_WON", "DISPUTE_LOST"]),
  refunded_minor: z.string().regex(/^\d+$/u),
  remaining_minor: z.string().regex(/^\d+$/u),
  financial_hold: z.boolean(),
});
export default async function ClientFinancesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; type?: string; statut?: string; page?: string; billingQuery?: string; billingPage?: string; sourcePage?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const fr = locale === "fr";
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/finances` }));
  const page = Math.min(100000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const kind = query.type === "SUBSCRIPTION" || query.type === "MISSION_RECEIPT" ? query.type : "";
  const statuses = fr
    ? {
        PENDING: "Confirmation attendue",
        CONFIRMED: "Confirmé",
        PARTIALLY_REFUNDED: "Restitué en partie",
        REFUNDED: "Remboursé",
        REVERSED: "Paiement annulé",
        DISPUTED: "Litige ouvert",
        DISPUTE_LOST: "Litige perdu",
      }
    : { PENDING: "بانتظار التأكيد", CONFIRMED: "مؤكد", PARTIALLY_REFUNDED: "تمت إعادة جزء", REFUNDED: "تم الاسترداد", REVERSED: "دفع ملغى", DISPUTED: "نزاع مفتوح", DISPUTE_LOST: "نزاع خاسر" };
  const events = fr
    ? {
        PAYMENT_INTENT: "Paiement d’abonnement préparé",
        PAYMENT_SUCCEEDED: "Paiement initial d’abonnement",
        MISSION_RECEIPT: "Règlement reçu par le sous-traitant",
        REFUND_SUCCEEDED: "Remboursement confirmé",
        PAYMENT_REVERSED: "Annulation confirmée du paiement",
        DISPUTE_OPENED: "Ouverture de litige",
        DISPUTE_WON: "Clôture favorable du litige",
        DISPUTE_LOST: "Clôture défavorable du litige",
      }
    : {
        PAYMENT_INTENT: "نية دفع الاشتراك",
        PAYMENT_SUCCEEDED: "دفعة الاشتراك الأصلية",
        MISSION_RECEIPT: "تسوية استلمها مقدم الخدمة",
        REFUND_SUCCEEDED: "استرداد مؤكد",
        PAYMENT_REVERSED: "إلغاء مؤكد للدفع",
        DISPUTE_OPENED: "فتح نزاع",
        DISPUTE_WON: "إغلاق النزاع لصالحكم",
        DISPUTE_LOST: "إغلاق النزاع لغير صالحكم",
      };
  const status = query.statut && Object.hasOwn(statuses, query.statut) ? query.statut : "";
  const result = await (await getSupabaseServerClient()).rpc("list_client_financial_page", { p_organization_id: space.selectedOrganizationId, p_kind: kind, p_status: status, p_page: page });
  const parsed = z.array(entrySchema).safeParse(result.data);
  const rows = parsed.success ? parsed.data.slice(0, 20) : [];
  const readFailed = Boolean(result.error || !parsed.success);
  const date = casablancaDateFormat(fr ? "fr-MA" : "ar-MA", { dateStyle: "medium" });
  const columns = fr ? ["Opération", "Date", "Montant", "Statut", "Dossier"] : ["العملية", "التاريخ", "المبلغ", "الحالة", "الملف"];
  const tones: Record<keyof typeof statuses, string> = {
    PENDING: "sky",
    CONFIRMED: "mint",
    PARTIALLY_REFUNDED: "violet",
    REFUNDED: "violet",
    REVERSED: "neutral",
    DISPUTED: "peach",
    DISPUTE_LOST: "peach",
  };
  const pageHref = (value: number) =>
    `?${new URLSearchParams({ organizationId: space.selectedOrganizationId, type: kind, statut: status, page: String(value), billingQuery: query.billingQuery ?? "", billingPage: query.billingPage ?? "1", sourcePage: query.sourcePage ?? "1" })}`;
  const financesPath = `/${locale}/client/finances?${new URLSearchParams({ organizationId: space.selectedOrganizationId, type: kind, statut: status, page: String(page), billingQuery: query.billingQuery ?? "", billingPage: query.billingPage ?? "1", sourcePage: query.sourcePage ?? "1" })}`;
  return (
    <ClientAppShell
      languagePath={financesPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="finance"
      title={fr ? "Mes finances" : "أموالي"}
      lead={fr ? "Paiements d’abonnement et règlements de missions confirmés." : "مدفوعات الاشتراك وتسويات المهام المؤكدة."}
    >
      <FinancesBoard locale={locale} query={space.selectedQuery} organizationName={space.organizationName}>
        <section className="client-card client-pj-card" aria-labelledby="historique-financier">
          <header>
            <span className="client-rq-icon" data-shape="square" aria-hidden>
              <FileText className="size-5" />
            </span>
            <div>
              <h2 id="historique-financier">{fr ? "Historique des opérations" : "سجل العمليات"}</h2>
              <p>{fr ? "Vos paiements d’abonnement et les règlements reçus par vos prestataires." : "مدفوعات اشتراككم والتسويات التي استلمها مقدمو الخدمات."}</p>
            </div>
          </header>
          <form method="get" className="client-fi-filters">
            <input type="hidden" name="organizationId" value={space.selectedOrganizationId} />
            <label>
              {fr ? "Nature" : "النوع"}
              <select name="type" defaultValue={kind}>
                <option value="">{fr ? "Toutes" : "الكل"}</option>
                <option value="SUBSCRIPTION">{fr ? "Abonnement" : "اشتراك"}</option>
                <option value="MISSION_RECEIPT">{fr ? "Règlement de mission" : "تسوية مهمة"}</option>
              </select>
            </label>
            <label>
              {fr ? "Statut" : "الحالة"}
              <select name="statut" defaultValue={status}>
                <option value="">{fr ? "Tous" : "الكل"}</option>
                {Object.entries(statuses).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="client-rq-open">
              {fr ? "Filtrer" : "تصفية"}
            </button>
          </form>
          {readFailed ? (
            <WorkspaceFailure locale={locale} reason={result.error?.code === "42501" ? "FORBIDDEN" : "UNAVAILABLE"} returnPath={financesPath} supportReference="CLIENT-FINANCES" />
          ) : rows.length === 0 ? (
            <p role="status" className="client-dc-empty">
              {kind || status
                ? fr
                  ? "Aucune opération ne correspond à ces filtres."
                  : "لا توجد عمليات مطابقة لهذه المرشحات."
                : fr
                  ? "Aucune opération pour le moment. Vos paiements confirmés apparaîtront ici."
                  : "لا توجد عمليات حالياً. ستظهر مدفوعاتكم المؤكدة هنا."}
            </p>
          ) : (
            <table className="client-rq-table" role="table">
              <caption className="sr-only">{fr ? "Historique financier de l’organisation sélectionnée" : "السجل المالي للمنظمة المختارة"}</caption>
              <thead role="rowgroup">
                <tr role="row">
                  {columns.map((label) => (
                    <th key={label} role="columnheader" scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((row) => (
                  <tr role="row" key={`${row.kind}:${row.id}`}>
                    <td role="cell">
                      <div className="client-rq-need">
                        <span className="client-rq-doc" aria-hidden>
                          <FileText className="size-4" />
                        </span>
                        <span>
                          <strong>{events[row.event_type]}</strong>
                          <small dir="auto">{row.reference}</small>
                          {row.is_demo ? <small>{fr ? "Simulation de paiement" : "محاكاة دفع"}</small> : null}
                        </span>
                      </div>
                    </td>
                    <td role="cell" className="client-rq-date" data-label={columns[1]}>
                      {date.format(new Date(row.occurred_at))}
                    </td>
                    <td role="cell" data-label={columns[2]}>
                      <span className="client-fi-amount">
                        {formatMinorExact(row.amount_minor, row.currency, locale)}
                        {row.event_type === "PAYMENT_SUCCEEDED" && BigInt(row.refunded_minor) > BigInt(0) ? (
                          <>
                            <small>
                              {fr ? "Restitué" : "أُعيد"} : {formatMinorExact(row.refunded_minor, row.currency, locale)}
                            </small>
                            <small>
                              {fr ? "Conservé" : "المتبقي"} : {formatMinorExact(row.remaining_minor, row.currency, locale)}
                            </small>
                          </>
                        ) : null}
                      </span>
                    </td>
                    <td role="cell" data-label={columns[3]}>
                      <span className="client-rq-chip" data-tone={tones[row.status]}>
                        {statuses[row.status]}
                      </span>
                      {row.financial_hold ? <small>{fr ? "Nouvelles opérations suspendues" : "العمليات الجديدة معلقة"}</small> : null}
                    </td>
                    <td role="cell">
                      {row.mission_id ? (
                        <Link href={`/${locale}/client/missions/${row.mission_id}${space.selectedQuery}`} className="client-rq-open">
                          {fr ? "Voir la mission" : "عرض المهمة"}
                        </Link>
                      ) : (
                        <Link href={`/${locale}/client/abonnement${space.selectedQuery}`} className="client-rq-open">
                          {fr ? "Voir l’abonnement" : "عرض الاشتراك"}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!readFailed && (page > 1 || parsed.data!.length > 20) ? (
            <nav className="workspace-pager" aria-label={fr ? "Pages financières" : "الصفحات المالية"}>
              {page > 1 ? (
                <Link className="client-rq-open" href={pageHref(page - 1)}>
                  {fr ? "Précédent" : "السابق"}
                </Link>
              ) : null}
              {parsed.success && parsed.data.length > 20 ? (
                <Link className="client-rq-open" href={pageHref(page + 1)}>
                  {fr ? "Suivant" : "التالي"}
                </Link>
              ) : null}
            </nav>
          ) : null}
          <p className="client-rq-note client-dc-count">
            {fr
              ? "Un paiement préparé attend la confirmation de la banque. Un règlement de mission s’affiche quand le prestataire confirme l’avoir reçu. Un litige montre le montant concerné, sans nouveau débit."
              : "تنتظر نية الدفع تأكيد خدمة الدفع. تسويات المهام هي المقبوضات التي أكدها مقدم الخدمة. يعرض النزاع المبلغ المعني دون أن يمثل خصماً جديداً."}
          </p>
        </section>
        <CommercialDocuments
          locale={locale}
          organizationId={space.selectedOrganizationId}
          query={(query.billingQuery ?? "").trim().slice(0, 200)}
          page={Math.min(100000, Math.max(1, Number.parseInt(query.billingPage ?? "1", 10) || 1))}
          sourcePage={Math.min(100000, Math.max(1, Number.parseInt(query.sourcePage ?? "1", 10) || 1))}
          financialFilters={{ type: kind, statut: status, page: String(page) }}
        />
      </FinancesBoard>
    </ClientAppShell>
  );
}
