import type { CommissionShareModel } from "@/modules/franchise/data/finance/commission-shares";
import { Percent } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { plural } from "@/modules/shared/lib/format/plural";

export type FranchiseCommissionShares =
  | { status: "success"; model: CommissionShareModel; truncated: boolean }
  | { status: "error" };

/** « Votre part des commissions » : one line per paid mission, with the case that set the franchise share. */
export function CommissionSharesSection({ locale, shares }: { locale: Locale; shares: FranchiseCommissionShares }) {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  return (
    <section className="client-card client-stack" aria-labelledby="franchise-commission-shares">
      <WorkspaceHeading id="franchise-commission-shares" Icon={Percent} tone="mint" title={t("Votre part des commissions de missions", "حصتكم من عمولات المهام")} detail={t("Ce que chaque mission payée vous rapporte.", "ما تجلبه لكم كل مهمة مؤداة.")}>
        {shares.status === "success" && shares.model.totals.length > 0 ? (
          <p className="client-access-note">
            {shares.model.totals.map((total) => (
              <span key={total.currency}>{t("Total", "المجموع")} : <bdi dir="ltr"><strong>{total.share}</strong></bdi> · {plural(total.count, locale, { one: "{n} mission payée", other: "{n} missions payées" }, { one: "مهمة مؤداة واحدة", two: "مهمتان مؤداتان", few: "{n} مهام مؤداة", other: "{n} مهمة مؤداة" })}</span>
            ))}
          </p>
        ) : null}
      </WorkspaceHeading>
      <p>{t(
        "Matricia garde une commission sur chaque mission payée et en retire les frais. Votre part du reste dépend de qui a amené le client et le sous-traitant. Elle ne change plus après le paiement.",
        "تقتطع Matricia عمولة من كل مهمة مؤداة وتخصم منها الرسوم. تتوقف حصتكم من الباقي على من جلب العميل والمقاول من الباطن. ولا تتغير بعد الأداء.",
      )}</p>
      {shares.status === "error" ? (
        <p role="status">{t("Les répartitions de commission sont momentanément indisponibles. Réessayez plus tard.", "توزيعات العمولة غير متاحة مؤقتاً. أعيدوا المحاولة لاحقاً.")}</p>
      ) : shares.model.lines.length === 0 ? (
        <p role="status">{t(
          "Aucune mission payée pour le moment. Une ligne avec votre part s’ajoutera ici à chaque paiement confirmé.",
          "لم تُوزَّع بعد أي مهمة مؤداة لامتيازكم. سيضيف كل أداء تؤكده مالية Matricia سطراً هنا بحصتكم.",
        )}</p>
      ) : (
        <div tabIndex={0} className="client-table-wrap" role="region" aria-labelledby="franchise-commission-shares">
          <table className="client-space-table">
            <thead>
              <tr>
                <th scope="col">{t("Payée le", "تاريخ الأداء")}</th>
                <th scope="col">{t("Pourquoi cette part", "سبب هذه الحصة")}</th>
                <th scope="col">{t("Prix HT", "السعر دون رسوم")}</th>
                <th scope="col">{t("Commission nette", "العمولة الصافية")}</th>
                <th scope="col">{t("Votre fraction", "نسبتكم")}</th>
                <th scope="col">{t("Votre part", "حصتكم")}</th>
              </tr>
            </thead>
            <tbody>
              {shares.model.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.paidOn}</td>
                  <td>{line.explanation}</td>
                  <td><bdi dir="ltr">{line.price}</bdi></td>
                  <td><bdi dir="ltr">{line.net}</bdi>{line.fees ? <small className="client-access-note"> {t("après frais", "بعد الرسوم")} <bdi dir="ltr">{line.fees}</bdi></small> : null}</td>
                  <td><bdi dir="ltr">{line.fraction}</bdi></td>
                  <td><strong><bdi dir="ltr">{line.share}</bdi></strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shares.status === "success" && shares.truncated ? <p className="client-access-note">{t("Seules les 50 dernières missions sont affichées ; vos relevés contiennent l'historique complet.", "تُعرض آخر 50 مهمة فقط؛ تتضمن كشوفكم السجل الكامل.")}</p> : null}
    </section>
  );
}
