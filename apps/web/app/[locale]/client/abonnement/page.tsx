import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { SubscriptionUpgradeOptions } from "@/modules/client/screens/abonnement/upgrade-options";
import { randomUUID } from "node:crypto";
import { loadSubscriptionFunding } from "@/modules/client/screens/abonnement/funding";
import { SubscriptionFundingNotice } from "@/modules/client/screens/abonnement/funding-notice";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { getSubscriptionMessages } from "@/modules/client/screens/abonnement/messages";
import { subscriptionDateLabels } from "@/modules/client/screens/abonnement/display";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { SubscriptionPanel } from "@/modules/client/screens/abonnement/subscription-panel";
import { SubscriptionBoard } from "@/modules/client/screens/spaces/subscription-board";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { createServerCreditsRepository } from "@/modules/shared/lib/credits-wallet/server-repository";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { listOrganizationRoles } from "@/app/[locale]/organisation/roles/actions";
import { subscriptionMemberCount } from "@/modules/client/screens/abonnement/member-count";
import { availablePaymentGateways } from "@/modules/shared/lib/payment-availability";
import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Abonnement", ar: "الاشتراك" });
}

export default async function SubscriptionPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const { locale } = await params;
  const { organizationId } = await searchParams;
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/abonnement` }));
  const creditsOpen = isLaunchFeatureOpen("CREDITS", await loadLaunchFeatureEnv());
  const [result, creditsResult, roles, gateways] = await Promise.all([
    loadSubscriptionDashboard(space.selectedOrganizationId),
    creditsOpen ? createServerCreditsRepository(space.selectedOrganizationId).then((repository) => repository.load()) : Promise.resolve(null),
    listOrganizationRoles(),
    availablePaymentGateways(),
  ]);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/abonnement` }));
  const messages = getSubscriptionMessages(locale);
  const c = spaceCopy(locale);
  if (result.status === "error") {
    return (
      <ClientAppShell locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="subscription" title={creditsOpen ? c.subPageTitle : c.subOnlyTitle} lead={creditsOpen ? c.subPageLead : c.subOnlyLead} kicker={c.kicker}>
        <p role="alert" className="client-card">{messages.error}</p>
      </ClientAppShell>
    );
  }
  const keys = Object.fromEntries(["trial", ...result.dashboard.plans.map((plan) => plan.id)].map((key) => [key, randomUUID()]));
  const selectedId = result.dashboard.organizationId;
  const funding = await loadSubscriptionFunding(selectedId);
  const wallets = creditsResult?.status === "success" ? creditsResult.value.wallets.filter((wallet) => wallet.organizationId === selectedId) : [];
  const boxes = creditsResult?.status === "success" ? creditsResult.value.customerBoxes.filter((box) => box.organizationId === selectedId) : [];
  const catalog = creditsResult?.status === "success" ? creditsResult.value.boxes : [];
  const redemptions = creditsResult?.status === "success" ? creditsResult.value.redemptions.filter((item) => item.organizationId === selectedId) : [];
  return (
    <ClientAppShell locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="subscription" title={creditsOpen ? c.subPageTitle : c.subOnlyTitle} lead={creditsOpen ? c.subPageLead : c.subOnlyLead} kicker={result.dashboard.organizationName}>
      {creditsResult?.status === "success" && creditsResult.value.catalogUnavailable ? <p role="alert" className="client-card">{locale === "fr" ? "Les versions des Boxes n’ont pas pu être chargées. Les quantités de crédits restent consultables." : "تعذر تحميل نسخ الصناديق. يمكن الاطلاع على كميات الأرصدة."}</p> : null}
      <SubscriptionBoard
        locale={locale}
        query={space.selectedQuery}
        dashboard={result.dashboard}
        showCredits={creditsOpen}
        credits={{
          available: creditsResult?.status === "success",
          balance: wallets[0]?.balance ?? (locale === "fr" ? "Aucun solde enregistré" : "لا يوجد رصيد مسجل"),
          unitCode: wallets[0]?.unitCode ?? "",
          memberCount: await subscriptionMemberCount(roles, selectedId),
          boxes: boxes.map((box) => {
            const version = catalog.find((item) => item.id === box.boxVersionId);
            return {
              id: box.id,
              name: version ? (locale === "ar" ? version.nameAr : version.nameFr) : locale === "fr" ? "Version de la Box indisponible" : "نسخة الصندوق غير متاحة",
              budget: version ? `${version.creditBudget} ${locale === "fr" ? "crédits" : "رصيد"}` : (locale === "fr" ? "Aucun budget de crédits défini" : "لا توجد ميزانية أرصدة محددة"),
              href: `/${locale}/client/credits${space.selectedQuery}`,
            };
          }),
          operations: redemptions.slice(0, 6).map((item) => ({
            id: item.id,
            title: workflowStatusLabel(item.status,locale),
            quantity: item.reservedCredits,
            href: `/${locale}/client/credits${space.selectedQuery}`,
          })),
        }}
      >
        <div className="client-stack">
          <SubscriptionPanel showCredits={creditsOpen} dateLabels={subscriptionDateLabels(result.dashboard,locale)} dashboard={result.dashboard} locale={locale} messages={messages} keys={keys} gateways={gateways} />
          {/* Without a subscription the card above already says so, with the way to start one. */}
          {!result.dashboard.subscription && funding?.status === "NO_ACTIVE_PAID_CYCLE" ? null : <SubscriptionFundingNotice showCredits={creditsOpen} funding={funding} locale={locale} organizationId={selectedId} />}
          <SubscriptionUpgradeOptions locale={locale} organizationId={selectedId}/>
        </div>
      </SubscriptionBoard>
    </ClientAppShell>
  );
}
