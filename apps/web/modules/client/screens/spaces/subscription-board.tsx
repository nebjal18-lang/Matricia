import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { BadgeCheck,Boxes,CalendarClock,CreditCard,LifeBuoy,ReceiptText,Users } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { type SubscriptionDashboard } from "@/modules/shared/lib/subscriptions/model";
import { formatMinorExact as formatMinor } from "@/modules/shared/lib/solution-insights/model";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { planName,subscriptionDateLabel } from "../abonnement/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

export type SubscriptionCreditsView = {
  balance: string;
  unitCode: string;
  memberCount: number | null;
  available?: boolean;
  boxes: Array<{ id: string; name: string; budget: string; href: string }>;
  operations: Array<{ id: string; title: string; quantity: string; href: string }>;
};

export function SubscriptionBoard({
  locale,
  query,
  dashboard,
  credits,
  showCredits = true,
  children,
}: {
  locale: Locale;
  query: string;
  dashboard: SubscriptionDashboard;
  credits: SubscriptionCreditsView;
  /** Faux tant que les crédits et Boxes sont gelés au lancement : aucune section ni lien vers eux. */
  showCredits?: boolean;
  children?: ReactNode;
}) {
  const c = spaceCopy(locale), ar = locale === "ar";
  const subscription = dashboard.subscription;
  const plan = subscription?.currentPlan;
  const cycles = subscription?.cycles ?? [];
  const unavailable = locale === "ar" ? "غير متاح" : "Non disponible";
  return (
    <main className="client-page client-stack">
      <nav className="client-tabs" aria-label={c.subPageTitle}>
        <HashAwareLink href="#abonnement" aria-current="page">{c.mySub}</HashAwareLink>
        <HashAwareLink href="#subscription-plans">{ar ? "الخطط" : "Les offres"}</HashAwareLink>
        <HashAwareLink href="#factures">{c.paymentsTab}</HashAwareLink>
        {showCredits ? (
          <>
            <HashAwareLink href="#credits">{c.myCredits}</HashAwareLink>
            <HashAwareLink href="#boxes">{c.boxesTab}</HashAwareLink>
          </>
        ) : null}
      </nav>
      <WorkspaceFigures title={c.mySub} items={[
        { id: "plan", label: ar ? "الخطة" : "Offre", value: plan ? planName(plan.code) : c.noSubYet, ...(subscription ? { note: workflowStatusLabel(subscription.status, locale) } : {}), tone: subscription?.status === "ACTIVE" ? "mint" : "coral", Icon: BadgeCheck, href: "#abonnement" },
        { id: "end", label: ar ? "نهاية الفترة" : "Fin de période", value: subscription?.currentPeriodEnd ? subscriptionDateLabel(subscription.currentPeriodEnd, locale) : ar ? "لا فترة جارية" : "Aucune en cours", tone: "peach", Icon: CalendarClock },
        { id: "people", label: c.usersActive, value: <bdi>{credits.memberCount ?? unavailable}</bdi>, tone: "violet", Icon: Users },
        ...(showCredits ? [
          { id: "credits-balance", label: c.creditsAvailable, value: <bdi>{credits.balance}</bdi>, tone: "mint" as const, Icon: CreditCard },
          { id: "boxes-count", label: c.boxesAvailable, value: credits.available === false ? unavailable : <bdi>{credits.boxes.length}</bdi>, tone: "peach" as const, Icon: Boxes },
        ] : []),
      ]} />
      <div id="abonnement" className="client-stack">{children}</div>
      <section className="client-card" id="factures" aria-labelledby="subscription-cycles">
        <WorkspaceHeading id="subscription-cycles" Icon={ReceiptText} tone="peach" title={ar ? "الفترات المدفوعة" : "Périodes payées"} {...(cycles.length ? {} : { detail: ar ? "لا فترة مدفوعة بعد. تظهر هنا كل فترة مع مبلغها." : "Aucune période payée pour le moment. Chacune apparaîtra ici avec son montant." })}>
          <HashAwareLink href={`/${locale}/client/finances${query}#documents-commerciaux`} className="client-ghost-link">{ar ? "جميع الفواتير" : "Toutes mes factures"}</HashAwareLink>
        </WorkspaceHeading>
        {cycles.length ? (
          <div className="client-table-wrap" role="region" tabIndex={0} aria-label={ar ? "الفترات المدفوعة" : "Périodes payées"}>
            <table className="client-space-table">
              <thead><tr><th>{ar ? "نهاية الفترة" : "Fin de période"}</th><th>{ar ? "الخطة" : "Offre"}</th><th>{ar ? "المبلغ" : "Montant"}</th><th><span className="sr-only">{ar ? "إجراء" : "Action"}</span></th></tr></thead>
              <tbody>
                {cycles.slice(0, 12).map((cycle) => (
                  <tr key={cycle.id}>
                    <td>{subscriptionDateLabel(cycle.periodEnd, locale)}</td>
                    <td>{planName(cycle.plan.code)}</td>
                    <td><bdi dir="ltr">{formatMinor(cycle.amountMinor, cycle.currency, locale)}</bdi></td>
                    <td><Link href={`/${locale}/client/abonnement/cycles/${cycle.id}${query}`} className="client-text-link">{ar ? "عرض الفترة" : "Voir la période"}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
      {showCredits ? (
        <>
          <section className="client-stack" id="credits">
            <article className="client-card">
              <header className="client-priority-head">
                <h2>{c.myCredits}</h2>
                <Link href={`/${locale}/client/credits${query}`} className="client-text-link">
                  {c.seeAll}
                </Link>
              </header>
              <p>{c.creditExplain}</p>
              <p>
                <strong dir="ltr">
                  {credits.balance} {credits.unitCode}
                </strong>
              </p>
              {credits.operations.length === 0 ? (
                <p role="status">{locale === "ar" ? "لا عمليات رصيد ظاهرة بعد." : "Aucune opération de crédits visible pour le moment."}</p>
              ) : (
                <ul className="client-feed">
                  {credits.operations.slice(0, 4).map((item) => (
                    <li key={item.id}>
                      <Link href={item.href}>
                        <span>{item.title}</span>
                        <em dir="ltr">{item.quantity}</em>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link href={`/${locale}/client/credits${query}`} className="client-cta">
                {c.seeCredits}
              </Link>
            </article>
          </section>
          <section className="client-stack" id="boxes">
            <article className="client-card">
              <header className="client-priority-head">
                <h2>{c.myBoxes}</h2>
                <Link href={`/${locale}/client/credits${query}`} className="client-text-link">
                  {c.seeAllBoxes}
                </Link>
              </header>
              {credits.available === false ? (
                <p role="alert">
                  {locale === "ar"
                    ? "تعذر تحميل الصناديق والأرصدة في نطاق صلاحياتكم. أعيدوا المحاولة عبر صفحة الأرصدة."
                    : "Les Box et crédits ne peuvent pas être chargés dans votre périmètre d’accès. Réessayez depuis la page des crédits."}
                </p>
              ) : credits.boxes.length === 0 ? (
                <p>{locale === "ar" ? "لا صندوق ظاهر لهذه المؤسسة." : "Aucune Box visible pour cette organisation."}</p>
              ) : (
                <ul className="client-feed">
                  {credits.boxes.map((box) => (
                    <li key={box.id}>
                      <Link href={box.href}>
                        <Boxes className="size-4" aria-hidden />
                        <span>{box.name}</span>
                        <em dir="ltr">{box.budget}</em>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      ) : null}
      <section className="client-card" aria-labelledby="subscription-help">
        <WorkspaceHeading id="subscription-help" Icon={LifeBuoy} title={ar ? "سؤال حول اشتراككم؟" : "Une question sur votre abonnement ?"} detail={ar ? "الدفع أو تغيير الخطة أو الفواتير: يجيبكم فريق ماتريسيا." : "Paiement, changement d’offre, factures : l’équipe Matricia vous répond."}>
          <Link href={`/${locale}/contact${query}`} className="client-ghost-link">{c.contactAssist}</Link>
        </WorkspaceHeading>
      </section>
    </main>
  );
}
