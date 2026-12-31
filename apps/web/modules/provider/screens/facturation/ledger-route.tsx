import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadBillingWorkspace } from "@/modules/provider/data/billing/workspace";
import { loadMatriciaTransferDetails } from "@/modules/provider/data/billing/transfer-details";
import { MatriciaTransferDetailsCard } from "./transfer-details-card";
import { ProviderBillingWorkspace } from "./workspace-panel";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { notFound,redirect } from "next/navigation";
import { loadProviderBilling,loadProviderCommissions } from "@/modules/provider/data/billing/repository";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { ProviderLedgerBoard,type LedgerKind } from "@/modules/provider/screens/facturation/ledger-board";
import { getBillingMessages } from "@/modules/provider/screens/facturation/messages";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { loadBillingMissionOptions } from "@/modules/provider/screens/facturation/options";
import { headline } from "@/modules/shared/lib/format/headline";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export async function renderProviderLedgerPage(
  kind: LedgerKind,
  params: Promise<{ locale: string }>,
  searchParams: Promise<{ organizationId?: string;page?:string }>,
) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  const path=`/${locale}/sous-traitant/facturation/${kind==="factures"?"factures-matricia":kind==="commissions"?"commissions":kind}`;
  const retryHref=path+(query.organizationId?`?organizationId=${encodeURIComponent(query.organizationId)}`:"")+(query.page?`${query.organizationId?"&":"?"}page=${encodeURIComponent(query.page)}`:"");
  if (space.status === "unauthenticated") redirect(connexionHref(locale,{next:retryHref}));
  const m = getBillingMessages(locale);
  const title = m.ledgerNav;
  const lead = locale === "ar" ? "كشف الشهر والفواتير والعمولات وآجال الأداء لماتريسيا، في مكان واحد." : "Votre relevé du mois, vos factures, vos commissions et vos échéances Matricia, au même endroit.";
  const blocked=providerContextReadState(space,query.organizationId);
  if(blocked)return<ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={title} lead={lead}><ProviderReadState locale={locale} organizations={space.organizations} state={blocked} retryHref={retryHref}/></ProviderAppShell>;
  const result = await loadProviderBilling(space.selectedOrganizationId!,undefined,Math.max(1,Math.min(100000,Number.parseInt(query.page??"1",10)||1)));
  if(result.status==="error"&&result.reason==="UNAUTHENTICATED")redirect(connexionHref(locale,{next:retryHref}));
  if (result.status === "error") {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={title} lead={lead}>
        <ProviderReadState locale={locale} state={result.reason==="FORBIDDEN"?"forbidden":result.reason==="NO_BILLING_ORGANIZATION"?"no-organization":"unavailable"} retryHref={retryHref}/>
      </ProviderAppShell>
    );
  }
  const commissions = kind === "commissions" ? await loadProviderCommissions(result.dashboard.organizationId) : null;
  if (commissions && commissions.status === "error") {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={title} lead={lead}>
        <ProviderReadState locale={locale} state="unavailable" retryHref={retryHref} unavailableMessage={m.loadError} />
      </ProviderAppShell>
    );
  }
  const [workspace,missions]=kind==="pre-releve"?await Promise.all([loadBillingWorkspace(result.dashboard.organizationId),loadBillingMissionOptions(result.dashboard.organizationId,locale)]):[null,[]];
  const missionNames=Object.fromEntries(missions.map(mission=>[mission.id,headline(mission.title).title]));
  const missionClients=Object.fromEntries(missions.flatMap(mission=>mission.client?[[mission.id,mission.client]as const]:[]));
  const showTransfer=kind==="factures"||kind==="commissions"||kind==="echeancier";
  const transferDetails=showTransfer?await loadMatriciaTransferDetails():null;
  return (
    <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" title={title} lead={lead}>
      <ProviderLedgerBoard locale={locale} query={space.selectedQuery} kind={kind} dashboard={result.dashboard} receipts={commissions?.status === "success" ? commissions.receipts : []} planKey={kind === "echeancier" ? crypto.randomUUID() : undefined} today={casablancaToday()} missionNames={missionNames} missionClients={missionClients} />
      {showTransfer?<div className="client-page"><MatriciaTransferDetailsCard locale={locale} details={transferDetails}/></div>:null}
      {kind==="pre-releve"?(workspace?<div className="client-page"><ProviderBillingWorkspace value={workspace} locale={locale} missionNames={missionNames} organizationId={result.dashboard.organizationId}/></div>:<p role="alert">{locale==="ar"?"تعذر تحميل كشف الشهر.":"Impossible de charger le relevé du mois."}</p>):null}
      <ProviderListPagination locale={locale} path={`/${locale}/sous-traitant/facturation/${kind==="factures"?"factures-matricia":kind==="commissions"?"commissions":kind}`} query={space.selectedQuery} page={result.dashboard.listPage??1} hasMore={Boolean(result.dashboard.hasMoreInvoices)}/>
    </ProviderAppShell>
  );
}

function casablancaToday(): string {
  return casablancaDateFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
