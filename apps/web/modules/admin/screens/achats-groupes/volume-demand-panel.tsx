import { CalendarClock,History } from "lucide-react";
import { businessReference } from "@/modules/shared/lib/format/business-reference";
import type { AdminVolumeDemand } from "@/modules/admin/data/catalog/model";
import { presentDateOnly } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatExactUnits } from "@/modules/shared/lib/volume-procurement/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getCommerceMessages } from "@/modules/admin/screens/finance/commerce-messages";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

export function VolumeDemandPanel({ locale, demand, serviceNames = {} }: { locale: Locale; demand: AdminVolumeDemand; serviceNames?: Record<string, string> }) {
  const m = getCommerceMessages(locale);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const month = (value: string) => new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-MA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
  return (
    <div className="ws-pair" id="volume-demand">
      <section className="client-card" aria-labelledby="volume-history">
        <WorkspaceHeading id="volume-history" Icon={History} title={t("Réservé et consommé", "المحجوز والمستهلك")} detail={demand.default_reservation_ttl_hours ? t(`Sur 12 mois. Une réservation tient ${demand.default_reservation_ttl_hours} heures.`, `خلال 12 شهرا. يدوم الحجز ${demand.default_reservation_ttl_hours} ساعة.`) : t("Sur 12 mois.", "خلال 12 شهرا.")} />
        {demand.history.length === 0 ? <p>{m.empty}</p> : (
          <div className="client-table-wrap" role="region" aria-label={m.history} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Mois", "الشهر")}</th><th scope="col">{t("Réservé", "المحجوز")}</th><th scope="col">{t("Consommé", "المستهلك")}</th><th scope="col">{t("Réservations", "الحجوزات")}</th></tr></thead>
              <tbody>
                {demand.history.map((item) => (
                  <tr key={`${item.month_start}-${item.sku_code}`}>
                    <th scope="row"><bdi>{serviceNames[item.sku_code] ?? businessReference(item.sku_code)}</bdi></th>
                    <td>{month(item.month_start)}</td>
                    <td><bdi>{formatExactUnits(item.reserved_units, locale)}</bdi></td>
                    <td><bdi>{formatExactUnits(item.consumed_units, locale)}</bdi></td>
                    <td>{item.reservation_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="client-card" aria-labelledby="volume-forecast">
        <WorkspaceHeading id="volume-forecast" Icon={CalendarClock} tone="peach" title={t("Prévu avec les sous-traitants", "المتفق عليه مع المقاولين")} detail={t("Les quantités négociées, accord par accord.", "الكميات المتفاوض عليها، اتفاقا باتفاق.")} />
        {demand.forecasts.length === 0 ? <p>{m.empty}</p> : (
          <div className="client-table-wrap" role="region" aria-label={m.demandForecast} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{t("Accord", "الاتفاق")}</th><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Quantité", "الكمية")}</th><th scope="col">{t("Période", "الفترة")}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>
              <tbody>
                {demand.forecasts.map((item) => (
                  <tr key={item.agreement_code}>
                    <th scope="row"><bdi>{businessReference(item.agreement_code)}</bdi></th>
                    <td><bdi>{serviceNames[item.sku_code] ?? businessReference(item.sku_code)}</bdi></td>
                    <td><bdi>{formatExactUnits(item.forecast_units, locale)}</bdi></td>
                    <td>{t("Du", "من")} {presentDateOnly(item.valid_from, locale)} {t("au", "إلى")} {presentDateOnly(item.valid_to, locale)}</td>
                    <td><span className="client-status-chip">{localizeStatus(item.status, locale)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
