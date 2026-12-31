import Link from "@/modules/shared/ui/intent-link";
import { Files } from "lucide-react";
import type { ParcoursSpaceRow } from "@/modules/admin/data/spaces/parcours-space-rows";
import { spaceHref } from "@/modules/admin/data/spaces/screen-catalog";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";

type QuoteRow = Pick<ParcoursSpaceRow, "id" | "href" | "title" | "cells" | "status" | "extras" | "fixture" | "demoFilm">;
export type QuoteGroup = { requestId: string; title: string; client: string; offers: QuoteRow[] };

const CLOSED = /REJECTED|DECLINED|EXPIRED|WITHDRAWN|CANCELLED|SUPERSEDED|DRAFT/i;
/** Cell positions of a quote row (see mapDevisRows). */
const CELL = { provider: 2, version: 3, lines: 4, net: 5, tax: 6, total: 7, validity: 8, compliance: 9 } as const;

/** Offers can only be compared inside one request: the same need, the same client. */
export function groupQuotesByRequest(rows: readonly QuoteRow[]): QuoteGroup[] {
  const groups = new Map<string, QuoteGroup>();
  for (const row of rows) {
    const requestId = row.extras?.requestId;
    if (!requestId) continue;
    const group = groups.get(requestId) ?? { requestId, title: row.extras?.requestTitle ?? row.title, client: row.extras?.clientName ?? "", offers: [] };
    group.offers.push(row);
    groups.set(requestId, group);
  }
  return [...groups.values()].filter((group) => group.offers.length > 1).sort((a, b) => b.offers.length - a.offers.length);
}

/** Exact minor units; null when the currencies differ, because the totals then say nothing to each other. */
export function lowestOfferId(offers: readonly QuoteRow[]): string | null {
  const open = offers.filter((row) => !CLOSED.test(row.status) && /^\d+$/.test(row.extras?.totalMinor ?? ""));
  if (open.length < 2 || new Set(open.map((row) => row.extras?.currency)).size !== 1) return null;
  const amounts = open.map((row) => BigInt(row.extras?.totalMinor ?? "0"));
  const lowest = amounts.reduce((a, b) => (b < a ? b : a));
  const winners = open.filter((_, index) => amounts[index] === lowest);
  return winners.length === 1 ? winners[0]!.id : null;
}

export function QuoteCompareBoard({ locale, query, rows }: { locale: Locale; query: string; rows: readonly QuoteRow[] }) {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const groups = groupQuotesByRequest(rows);
  const criteria: Array<[string, number]> = [
    [t("Total TTC", "الإجمالي شامل الضريبة"), CELL.total],
    [t("Montant HT", "المبلغ دون ضريبة"), CELL.net],
    [t("TVA", "الضريبة"), CELL.tax],
    [t("Lignes du devis", "بنود العرض"), CELL.lines],
    [t("Valable jusqu’au", "صالح إلى"), CELL.validity],
    [t("Conformité", "الامتثال"), CELL.compliance],
    [t("Version", "النسخة"), CELL.version],
  ];
  return (
    <div className="client-page" data-admin-layout="compare" data-admin-space="devis">
      <article className="admin-banner" data-tone="sky">
        <strong>{t("La décision appartient au client.", "القرار يعود للعميل.")}</strong>
        <p>{t("Vous comparez en lecture seule les offres reçues pour une même demande.", "تقارنون للقراءة فقط العروض الواردة على الطلب نفسه.")}</p>
      </article>
      {groups.length === 0 ? (
        <WorkspaceEmpty Icon={Files} title={t("Aucune demande n’a encore reçu deux offres.", "لا يوجد طلب تلقى عرضين بعد.")} detail={t("La comparaison s’ouvre dès qu’une demande reçoit un deuxième devis.", "تُفتح المقارنة عندما يتلقى الطلب عرضاً ثانياً.")}>
          <Link className="admin-soft-cta" href={spaceHref(locale, "demandes", query)}>{t("Voir les demandes", "عرض الطلبات")}</Link>
          <Link className="admin-soft-cta" href={spaceHref(locale, "devis", query)}>{t("Voir tous les devis", "عرض كل العروض")}</Link>
        </WorkspaceEmpty>
      ) : groups.map((group, index) => {
        const best = lowestOfferId(group.offers);
        const unequal = new Set(group.offers.map((row) => row.cells[CELL.lines])).size > 1;
        const heading = `compare-${group.requestId}`;
        return (
          <details key={group.requestId} className="client-card admin-compare" open={index === 0}>
            <summary className="min-h-11 cursor-pointer" id={heading}>
              <strong>{group.title}</strong> <span>{group.client ? `${group.client} · ` : ""}{group.offers.length} {t("offres", "عروض")}</span>
            </summary>
            {unequal ? <p className="admin-banner" data-tone="warn">{t("Ces offres n’ont pas le même nombre de lignes : vérifiez qu’elles couvrent le même travail avant de comparer les prix.", "لا تتضمن هذه العروض عدد البنود نفسه: تحققوا من أنها تغطي العمل نفسه قبل مقارنة الأسعار.")}</p> : null}
            <div className="client-table-wrap" role="region" tabIndex={0} aria-labelledby={heading}>
              <table className="client-space-table admin-compare__table">
                <thead>
                  <tr>
                    <th scope="col">{t("Critère", "المعيار")}</th>
                    {group.offers.map((row) => (
                      <th key={row.id} scope="col">
                        {row.cells[CELL.provider]}{" "}
                        <span className="client-status-chip" data-tone={CLOSED.test(row.status) ? "plum" : "sky"}>{localizeStatus(row.status, locale)}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {criteria.map(([label, cell]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {group.offers.map((row) => (
                        <td key={row.id} data-best={cell === CELL.total && row.id === best ? "true" : undefined}>
                          {row.cells[cell] || "—"}
                          {cell === CELL.total && row.id === best ? <> <span className="client-status-chip" data-tone="mint">{t("Prix le plus bas", "أقل سعر")}</span></> : null}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">{t("Détail", "التفاصيل")}</th>
                    {group.offers.map((row) => <td key={row.id}><Link className="client-text-link" href={row.href} aria-label={`${t("Ouvrir le devis de", "فتح عرض")} ${row.cells[CELL.provider]}`}>{t("Ouvrir le devis", "فتح العرض")}</Link></td>)}
                  </tr>
                </tbody>
              </table>
            </div>
            <p><Link className="admin-soft-cta" href={spaceHref(locale, "demandes", query, group.requestId)}>{t("Ouvrir la demande", "فتح الطلب")}</Link></p>
          </details>
        );
      })}
    </div>
  );
}
