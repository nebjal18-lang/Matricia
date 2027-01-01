import { ShoppingBag, CreditCard, PackageCheck } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import {workflowStatusLabel}from"@/modules/shared/lib/i18n/workflow-statuses";
import Link from "@/modules/shared/ui/intent-link";
import { planName } from "@/modules/client/screens/abonnement/display";
import { formatMinor } from "@/modules/provider/data/billing/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { SubscriptionDashboard } from "@/modules/shared/lib/subscriptions/model";
import type { VolumeDashboard } from "@/modules/shared/lib/volume-procurement/model";

const copy = {
  fr: {
    title: "Mes achats",
    lead: "Abonnement et achats groupés de votre entreprise.",
    needClient: "Activez le Mode Client pour acheter des services et suivre vos achats.",
    activate: "Ouvrir le Mode Client",
    activeRole: "Votre rôle actuel",
    providerRole: "Sous-traitant",
    clientRole: "Client",
    switchClient: "Passer en Mode Client",
    subscription: "Abonnement Matricia",
    noSubscription: "Aucun abonnement n’est encore créé pour cette organisation.",
    reservations: "Réservations d’achats groupés",
    emptyReservations: "Aucune réservation n’est enregistrée.",
    seeSubscription: "Voir l’abonnement",
    seeVolume: "Voir les achats groupés",
    plan: "Offre",
    price: "Prix par mois",
    benefit: "Service réservé",
    periodEnd: "Jusqu’au",
    status: "Statut",
    units: "Unités",
  },
  ar: {
    title: "مشترياتي",
    lead: "اشتراك مؤسستكم ومشترياتها المجمّعة.",
    needClient: "فعّلوا وضع العميل لشراء خدمات ومتابعة مشترياتكم.",
    activate: "فتح وضع العميل",
    activeRole: "دوركم الحالي",
    providerRole: "مقدّم خدمة",
    clientRole: "عميل",
    switchClient: "الانتقال إلى وضع العميل",
    subscription: "اشتراك ماتريسيا",
    noSubscription: "لم يُنشأ اشتراك لهذه المؤسسة بعد.",
    reservations: "حجوزات المشتريات المجمّعة",
    emptyReservations: "لا توجد حجوزات مسجّلة.",
    seeSubscription: "عرض الاشتراك",
    seeVolume: "عرض المشتريات المجمّعة",
    plan: "العرض",
    price: "السعر شهرياً",
    benefit: "الخدمة المحجوزة",
    periodEnd: "إلى غاية",
    status: "الحالة",
    units: "الوحدات",
  },
} as const;

export function getPurchaseMessages(locale: Locale) {
  return copy[locale];
}

function clientWorkspaceQuery(query: string) {
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  params.set("workspace", "client");
  const text = params.toString();
  return text ? `?${text}` : "?workspace=client";
}

export function ProviderPurchasesBoard({
  locale,
  query,
  hasClientRole,
  subscription,
  volume,
}: {
  locale: Locale;
  query: string;
  hasClientRole: boolean;
  subscription: SubscriptionDashboard | null;
  volume: VolumeDashboard | null;
}) {
  const m = getPurchaseMessages(locale);
  if (!hasClientRole) {
    return (
      <section id="achats" className="client-stack provider-purchases">
        <article className="client-card">
          <WorkspaceHeading id="purchases-1" Icon={ShoppingBag} title={m.title} />
          <p role="status"><strong>{m.activeRole} :</strong> {m.providerRole}</p>
          <p>{m.needClient}</p>
          <Link href={`/${locale}/sous-traitant/mode-client${query}`} className="client-cta">{m.activate}</Link>
        </article>
      </section>
    );
  }
  const current = subscription?.subscription;
  const plan = current?.currentPlan;
  const clientQuery = clientWorkspaceQuery(query);
  return (
    <section id="achats" className="client-stack provider-purchases">
      <section className="client-board client-board-compare">
        <article className="client-card">
          <WorkspaceHeading id="purchases-2" Icon={CreditCard} title={m.subscription}><Link href={`/${locale}/client/abonnement${clientQuery}`} className="client-text-link">{m.seeSubscription}</Link>
          </WorkspaceHeading>
          {current && plan ? (
            <dl className="ws-lines">
              <div><dt>{m.plan}</dt><dd>{planName(plan.code)}</dd></div>
              <div><dt>{m.status}</dt><dd>{workflowStatusLabel(current.status,locale)}</dd></div>
              <div><dt>{m.periodEnd}</dt><dd>{current.currentPeriodEnd ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(current.currentPeriodEnd)) : "—"}</dd></div>
              <div><dt>{m.price}</dt><dd dir="ltr">{formatMinor(plan.monthlyPriceMinor, plan.currency, locale)}</dd></div>
            </dl>
          ) : (
            <p>{m.noSubscription}</p>
          )}
        </article>
        <article className="client-card">
          <WorkspaceHeading id="purchases-3" Icon={PackageCheck} tone="mint" title={m.reservations}><Link href={`/${locale}/client/achats-groupes${clientQuery}`} className="client-text-link">{m.seeVolume}</Link>
          </WorkspaceHeading>
          {!volume || volume.reservations.length === 0 ? <p>{m.emptyReservations}</p> : (
            <table className="client-space-table">
              <thead><tr><th>{m.benefit}</th><th>{m.units}</th><th>{m.status}</th></tr></thead>
              <tbody>
                {volume.reservations.map((row) => (
                  <tr key={row.id}>
                    <td>{row.benefitReference}</td>
                    <td dir="ltr">{row.reservedUnits}</td>
                    <td>{workflowStatusLabel(row.status,locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      </section>
    </section>
  );
}
