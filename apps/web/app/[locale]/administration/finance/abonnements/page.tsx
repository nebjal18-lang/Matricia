import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { loadSingleAdminBootstrap } from "@/modules/admin/data/single-admin-bootstrap/repository";
import { loadPlanSubscribers,loadSubscriptionPlanGovernance } from "@/modules/admin/data/subscription-plans/repository";
import { SingleAdminBootstrapPanel } from "@/modules/admin/screens/finance/single-admin-bootstrap-panel";
import { SubscriptionPlansPanel } from "@/modules/admin/screens/finance/subscription-plans-panel";
import { subscriptionPlanCopy } from "@/modules/admin/screens/finance/subscription-plans-model";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export const dynamic = "force-dynamic";

/** Governed Premium / Gold / Platinum prices: propose, independent approval, immutable publication. */
export default async function AdminSubscriptionPlansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const result = await loadSubscriptionPlanGovernance();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/finance/abonnements` }));
  const c = subscriptionPlanCopy(locale);
  const [bootstrap, subscribers] = result.status === "success" ? await Promise.all([loadSingleAdminBootstrap(), loadPlanSubscribers()]) : [null, null];
  const decisionKeys = result.status === "success" ? Object.fromEntries(result.value.proposals.filter(p => p.status === "DRAFT").map(p => [p.id, { approve: randomUUID(), reject: randomUUID() }])) : {};
  return (
    <AdminModulePage locale={locale} active="finance" path="finance/abonnements" title={c.title} lead={c.lead}>
      {result.status === "success"
        ? <SubscriptionPlansPanel locale={locale} data={result.value} subscribers={subscribers} proposeKey={randomUUID()} decisionKeys={decisionKeys} today={new Date().toISOString().slice(0, 10)}/>
        : <p role="alert" className="client-card text-sm leading-6">{c.errors[result.reason]}</p>}
      {bootstrap && (bootstrap.eligible || bootstrap.active) ? <SingleAdminBootstrapPanel locale={locale} data={bootstrap} enableKey={randomUUID()} revokeKey={randomUUID()}/> : null}
    </AdminModulePage>
  );
}
