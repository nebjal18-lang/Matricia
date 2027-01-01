import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck,CalendarCheck,ReceiptText,Wallet } from "lucide-react";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { type SubscriptionSummary } from "@/modules/shared/lib/subscriptions/model";
import {formatMinorExact as formatMinor} from "@/modules/shared/lib/solution-insights/model";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const planName = (code: string) => code.charAt(0).toUpperCase() + code.slice(1).toLowerCase();

type Cycle = SubscriptionSummary["cycles"][number];

export function SubscriptionInvoice({
  locale,
  query,
  organizationName,
  cycle,
}: {
  locale: Locale;
  query: string;
  organizationName: string;
  cycle: Cycle;
}) {
  const ar = locale === "ar";
  return (
    <>
      <WorkspaceFigures
        title={ar ? "ملخص الفترة" : "La période en bref"}
        items={[
          { id: "amount", label: ar ? "المبلغ المدفوع" : "Montant payé", value: <bdi>{formatMinor(cycle.amountMinor, cycle.currency, locale)}</bdi>, tone: "mint", Icon: Wallet },
          { id: "plan", label: ar ? "العرض" : "Offre", value: planName(cycle.plan.code), tone: "violet", Icon: BadgeCheck },
          { id: "until", label: ar ? "نهاية الفترة" : "Fin de la période", value: formatDateCasablanca(cycle.periodEnd, locale), tone: "peach", Icon: CalendarCheck },
        ]}
      />
      <section className="client-card" aria-labelledby="cycle-detail">
        <WorkspaceHeading id="cycle-detail" Icon={ReceiptText} title={ar ? "تفاصيل الفترة" : "Détail de la période"} detail={organizationName}>
          <Link href={`/${locale}/client/finances${query}#documents-commerciaux`} className="client-cta">{ar ? "عرض الفواتير" : "Voir mes factures"}</Link>
        </WorkspaceHeading>
        <dl className="ws-lines">
          <div><dt>{ar ? "رقم الفترة" : "Période n°"}</dt><dd dir="ltr">{cycle.cycleNumber}</dd></div>
          <div><dt>{ar ? "من" : "Du"}</dt><dd>{formatDateCasablanca(cycle.periodStart, locale)}</dd></div>
          <div><dt>{ar ? "إلى" : "Au"}</dt><dd>{formatDateCasablanca(cycle.periodEnd, locale)}</dd></div>
          {cycle.paymentReference ? <div><dt>{ar ? "مرجع الدفع" : "Référence de paiement"}</dt><dd><bdi dir="ltr">{cycle.paymentReference}</bdi></dd></div> : null}
        </dl>
      </section>
    </>
  );
}
