import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import {workflowStatusLabel}from"@/modules/shared/lib/i18n/workflow-statuses";
import Link from "next/link";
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
    plan: "Plan",
    status: "Statut",
    period: "Période",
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
    plan: "الخطة",
    status: "الحالة",
    period: "الفترة",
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
          <header><h2>{m.title}</h2></header>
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
          <header className="client-priority-head">
            <h2>{m.subscription}</h2>
            <Link href={`/${locale}/client/abonnement${clientQuery}`} className="client-text-link">{m.seeSubscription}</Link>
          </header>
          {current && plan ? (
            <dl className="client-fact-grid">
              <div><small>{m.plan}</small><span>{plan.code} · {locale === "ar" ? `النسخة ${plan.version}` : `version ${plan.version}`}</span></div>
              <div><small>{m.status}</small><span>{workflowStatusLabel(current.status,locale)}</span></div>
              <div><small>{m.period}</small><span dir="ltr">{current.currentPeriodEnd ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(current.currentPeriodEnd)) : "—"}</span></div>
              <div><small>{m.plan}</small><span dir="ltr">{formatMinor(plan.monthlyPriceMinor, plan.currency, locale)}</span></div>
            </dl>
          ) : (
            <p>{m.noSubscription}</p>
          )}
        </article>
        <article className="client-card">
          <header className="client-priority-head">
            <h2>{m.reservations}</h2>
            <Link href={`/${locale}/client/achats-groupes${clientQuery}`} className="client-text-link">{m.seeVolume}</Link>
          </header>
          {!volume || volume.reservations.length === 0 ? <p>{m.emptyReservations}</p> : (
            <table className="client-space-table">
              <thead><tr><th>{m.plan}</th><th>{m.units}</th><th>{m.status}</th></tr></thead>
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
