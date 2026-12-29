import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderSectionAdvice } from "@/modules/provider/screens/home/section-advice";
import { loadProviderClientReceivables } from "@/modules/provider/data/billing/client-receivables";
import { ProviderBillingOverview } from "@/modules/provider/screens/facturation/billing-overview";
import { summarizeMatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { casablancaToday } from "@/modules/client/data/documents/expiry";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert, AlertTitle } from "@/modules/shared/ui/alert";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { loadProviderBilling } from "@/modules/provider/data/billing/repository";
import { BillingBoard } from "@/modules/provider/screens/spaces/boards";
import { BillingPanel } from "@/modules/provider/screens/facturation/billing-panel";
import { getBillingMessages } from "@/modules/provider/screens/facturation/messages";
import { loadBillingMissionOptions } from "@/modules/provider/screens/facturation/options";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { loadProviderPayments } from "@/modules/shared/lib/finance/direct-payment-data";
import { DecidePaymentsPanel } from "@/modules/shared/ui/direct-payment-forms";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Facturation", ar: "الفوترة" });
}

export default async function ProviderBillingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; page?: string; mission?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/facturation` }));
  const contextState = providerContextReadState(space, query.organizationId);
  const m = getBillingMessages(locale);
  const c = providerCopy(locale);
  if (contextState) {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={c.finTitle} lead={c.finLead}>
        <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`/${locale}/sous-traitant/facturation${space.selectedQuery}`} reason={space.readError ?? undefined} />
      </ProviderAppShell>
    );
  }
  const result = await loadProviderBilling(space.selectedOrganizationId ?? undefined, undefined, /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 1);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/facturation` }));
  const [missions, receivables] = result.status === "success"
    ? await Promise.all([loadBillingMissionOptions(result.dashboard.organizationId, locale), loadProviderClientReceivables(result.dashboard.organizationId, locale)])
    : [[], null];
  const directPayments = result.status === "success" ? await loadProviderPayments(result.dashboard.organizationId) : [];
  const receivableRows = receivables?.status === "success" ? receivables.rows : null;
  // "Déclarer l’encaissement" from a mission row preselects it and its remaining amount.
  const preselected = typeof query.mission === "string" ? receivableRows?.find((row) => row.missionId === query.mission) ?? null : null;
  const today = casablancaToday();
  return (
    <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={c.finTitle} lead={c.finLead}>
      <ProviderSectionAdvice section="billing" locale={locale} organizationId={space.selectedOrganizationId ?? null} query={space.selectedQuery} />
      <ProviderBillingOverview locale={locale} query={space.selectedQuery} balance={result.status === "success" ? summarizeMatriciaBalance(result.dashboard.invoices, today) : null} receivables={receivableRows} canDeclare={missions.length > 0} today={today} />
      {result.status === "success" ? <ProviderListPagination locale={locale} path={`/${locale}/sous-traitant/facturation`} query={space.selectedQuery} page={result.dashboard.listPage ?? 1} hasMore={Boolean(result.dashboard.hasMoreInvoices)} /> : null}
      <BillingBoard locale={locale} query={space.selectedQuery} dashboard={result.status === "success" ? result.dashboard : null} />
      <details id="facturation-operation" className="client-ops">
        <summary>{c.opsBilling}</summary>
        {result.status === "error" ? (
          <Alert variant={result.reason === "NO_BILLING_ORGANIZATION" ? "default" : "destructive"}><AlertTitle>{result.reason === "NO_BILLING_ORGANIZATION" ? m.noOrg : m.loadError}</AlertTitle></Alert>
        ) : (
          <>
            <BillingPanel dashboard={result.dashboard} missions={missions} preselected={preselected ? { missionId: preselected.missionId, remainingMinor: preselected.remainingMinor } : null} locale={locale} m={m} keys={Array.from({ length: 6 }, () => crypto.randomUUID())} />
            <DecidePaymentsPanel locale={locale} payments={directPayments} />
          </>
        )}
      </details>
    </ProviderAppShell>
  );
}
