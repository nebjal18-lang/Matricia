import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { formatExactMinor } from "@/modules/provider/data/missions/model";
import { invitationsAwaitingQuote,missionDisplayTitle } from "@/modules/provider/data/spaces/list-rows";
import { loadProviderContracts } from "@/modules/provider/data/missions/contracts";
import { buildContractCard } from "@/modules/provider/data/missions/contract-card";
import { loadRequestTitles } from "@/modules/provider/data/messages/request-titles";
import { providerContextReadState,type ProviderReadState as ProviderContextState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { buildProviderNav } from "@/modules/provider/ui/provider-nav";
import { loadProviderInvoiceDossier } from "@/modules/provider/data/billing/dossier";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { loadProviderBilling } from "@/modules/provider/data/billing/repository";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { loadConsultationSharedDocuments,loadProviderQuotes,loadProviderQuoteHistory } from "@/modules/provider/data/quotes/repository";
import { mergeConsultationDocuments,type ProviderQuoteDashboard } from "@/modules/provider/data/quotes/model";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { resolveProviderNestedView } from "@/modules/provider/data/spaces/nested-views";
import { workbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { findProviderObjectThread } from "@/modules/provider/data/messages/direct-thread";
import { loadProviderInbox } from "@/modules/provider/data/messages/inbox";
import { parseMessageCursor } from "@/app/[locale]/messagerie/history-navigation";
import { ProviderInboxBoard } from "@/modules/provider/screens/messages/inbox-board";
import { createInternalMessagingRepository } from "@/modules/shared/lib/internal-messaging/server-repository";
import { getMessagingMessages } from "@/app/[locale]/messagerie/messages";
import { providerFallbackPath } from "@/modules/shared/lib/connected-space/nested-fallbacks";
import { loadQuotePrefills } from "@/modules/provider/screens/devis/prefill";
import { getProviderQuoteMessages } from "@/modules/provider/screens/devis/messages";
import { QuotePreviewWorkbench } from "@/modules/provider/screens/devis/quote-preview";
import { MissionsPanel } from "@/modules/provider/screens/missions/missions-panel";
import { QuotePanel,QuoteSubmitForm } from "@/modules/provider/screens/devis/quote-panel";
import { ConsultationDetailWorkbench } from "@/modules/provider/screens/devis/consultation-detail";
import { QuoteEditorWorkbench } from "@/modules/provider/screens/devis/quote-editor";
import { InvoiceSettlementWorkbench } from "@/modules/provider/screens/facturation/invoice-settlement";
import { MatriciaPaymentForm } from "@/modules/provider/screens/facturation/declaration-forms";
import { quoteStatusLabel } from "@/modules/provider/screens/devis/status-labels";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { headline } from "@/modules/shared/lib/format/headline";
import { FileText } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { loadBillingMissionOptions } from "@/modules/provider/screens/facturation/options";
import { getBillingMessages } from "@/modules/provider/screens/facturation/messages";
import { getProviderMissionMessages } from "@/modules/provider/screens/missions/messages";
import {
CompanySecurityWorkbench,
MissionDeliveryWorkbench,
ProviderOutOfScope,
} from "@/modules/provider/screens/spaces/workbenches";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { getAccountSecurity } from "@/app/[locale]/securite/compte/actions";
import { listMySessions } from "@/app/[locale]/securite/sessions/actions";
import { loadProviderTeam } from "@/modules/provider/data/company/team";
import { loadProviderLegalSummary } from "@/modules/provider/data/company/legal-summary";
import { getRoleMessages } from "@/app/[locale]/organisation/roles/messages";

const recordId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

type Search = Promise<{ organizationId?: string; rfq?: string; q?: string; vue?: string; invitationId?: string; page?: string; before?: string; beforeId?: string }>;

function providerLoginNext(locale: string, organizationId?: string) {
  return organizationId
    ? `/${locale}/sous-traitant?organizationId=${encodeURIComponent(organizationId)}`
    : `/${locale}/sous-traitant`;
}

async function spaceOrRedirect(locale: string, organizationId?: string) {
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: providerLoginNext(locale, organizationId) }));
  return space;
}

function redirectIfUnauth(locale: string, reason: string | undefined, organizationId?: string) {
  if (reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: providerLoginNext(locale, organizationId) }));
}

function providerFailureState(reason: string): ProviderContextState {
  const contextStates: ProviderContextState[] = ["unavailable", "forbidden", "choose-organization", "no-organization"];
  if (contextStates.includes(reason as ProviderContextState)) return reason as ProviderContextState;
  if (["CONTEXT_REQUIRED", "ORGANIZATION_SELECTION_REQUIRED"].includes(reason)) return "choose-organization";
  if (["NO_ORGANIZATION", "NO_PROVIDER_ORGANIZATION", "NO_BILLING_ORGANIZATION"].includes(reason)) return "no-organization";
  if (reason === "FORBIDDEN") return "forbidden";
  return "unavailable";
}

function ProviderReadFailure({locale,space,active,reason}:{locale:Locale;space:Awaited<ReturnType<typeof spaceOrRedirect>>;active:import("@/modules/provider/ui/provider-app-shell").ProviderNavKey;reason:string}) {
 const state = providerFailureState(reason);
 const retryHref=buildProviderNav(locale,space.selectedQuery).find(item=>item.key===active)?.href??`/${locale}/tableau-de-bord${space.selectedQuery}`;
 return <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active={active}>
  <main className="client-page"><ProviderReadState locale={locale} organizations={space.organizations} state={state} retryHref={retryHref} reason={reason}/></main>
 </ProviderAppShell>;
}

function providerContextBoundary(locale:Locale,space:Awaited<ReturnType<typeof spaceOrRedirect>>,active:import("@/modules/provider/ui/provider-app-shell").ProviderNavKey,requestedOrganizationId?:string){
 const state=providerContextReadState(space,requestedOrganizationId);
 return state?<ProviderReadFailure locale={locale} space={space} active={active} reason={state}/>:null;
}

async function loadQuoteEntry(organizationId:string|undefined,entryId:string){
 const quoted=await loadProviderQuotes(organizationId,{quoteId:entryId});
 // Existing links may identify an accepted invitation before the first quote.
 // Only a successful empty quote lookup permits that independently scoped lookup.
 return quoted.status==="success"&&quoted.dashboard.invitations.length===0?loadProviderQuotes(organizationId,{invitationId:entryId}):quoted;
}

function quoteIdentities(ids: readonly string[]) {
  return Object.fromEntries(ids.map((id) => [id, { decision: randomUUID(), revision: randomUUID(), submit: randomUUID(), correlation: randomUUID() }]));
}

function findInvitation(dashboard: ProviderQuoteDashboard, quoteId: string) {
  return dashboard.invitations.find((item) => item.id === quoteId || item.quote?.id === quoteId || item.rfqId === quoteId) ?? null;
}

export async function ProviderConsultationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; consultationId: string }>;
  searchParams: Search;
}) {
  const [{ locale, consultationId }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"consult",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const w = workbenchCopy(locale as Locale);
  let result = await loadProviderQuotes(space.selectedOrganizationId ?? undefined,{invitationId:consultationId});
  if(result.status==="success"&&result.dashboard.invitations.length===0)result=await loadProviderQuotes(space.selectedOrganizationId??undefined,{rfqId:consultationId});
  redirectIfUnauth(locale, result.status === "error" ? result.reason : undefined, query.organizationId);
  if (result.status === "error") return <ProviderReadFailure locale={locale as Locale} space={space} active="consult" reason={result.reason} />;
  const found = result.status === "success" ? findInvitation(result.dashboard, consultationId) : null;
  if(found&&found.id!==consultationId)redirect(`/${locale}/sous-traitant/consultations/${found.id}${space.selectedQuery}`);
  const shared = found ? await loadConsultationSharedDocuments(found.id) : [];
  if(shared===null)return <ProviderReadFailure locale={locale as Locale} space={space} active="consult" reason="QUERY_FAILED"/>;
  const invitation = found
    ? {
        ...found,
        pack: {
          objective: found.pack?.objective ?? null,
          scope: found.pack?.scope ?? [],
          deliverables: found.pack?.deliverables ?? [],
          constraints: found.pack?.constraints ?? [],
          documents: mergeConsultationDocuments(found.pack?.documents ?? [], shared),
        },
      }
    : null;
  if (!invitation) {
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="consult" record title={locale === "ar" ? "طلب غير متاح" : "Demande indisponible"}>
        <ProviderOutOfScope locale={locale as Locale} query={space.selectedQuery} />
      </ProviderAppShell>
    );
  }
  const identities = invitation ? quoteIdentities([invitation.id]) : {};
  const decision = invitation ? identities[invitation.id] : undefined;
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="consult" record title={headline(invitation.description).title || w.consultDetailTitle} lead={locale === "ar" ? "اقرؤوا الطلب، اطرحوا أسئلتكم، ثم أجيبوا قبل الأجل." : "Lisez la demande, posez vos questions, puis répondez avant la date limite."}>
      <ConsultationDetailWorkbench
        locale={locale as Locale}
        query={space.selectedQuery}
        consultationId={consultationId}
        invitation={invitation}
        canManage={result.status === "success" ? result.dashboard.canManage : false}
        decisionIdentity={decision ? { decision: decision.decision, correlation: decision.correlation } : undefined}
      />
    </ProviderAppShell>
  );
}

export async function ProviderQuoteWorkbenchPage({
  params,
  searchParams,
  mode,
}: {
  params: Promise<{ locale: string; quoteId?: string }>;
  searchParams: Search;
  mode: "create" | "revise";
}) {
  const [{ locale, quoteId = "nouveau" }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"quotes",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const w = workbenchCopy(locale as Locale);
  const result = quoteId === "nouveau" ? await loadProviderQuotes(space.selectedOrganizationId ?? undefined,{...(query.invitationId === undefined ? {} : {invitationId:query.invitationId})}) : await loadQuoteEntry(space.selectedOrganizationId ?? undefined,quoteId);
  redirectIfUnauth(locale, result.status === "error" ? result.reason : undefined, query.organizationId);
  if (result.status === "error") return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason={result.reason} />;
  const invitation = result.status === "success" ? findInvitation(result.dashboard, quoteId === "nouveau" ? query.invitationId ?? "" : quoteId) : null;
  if ((quoteId !== "nouveau" || query.invitationId) && !invitation) {
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quotes" record title={locale === "ar" ? "عنصر غير متاح" : "Élément indisponible"}>
        <ProviderOutOfScope locale={locale as Locale} query={space.selectedQuery} />
      </ProviderAppShell>
    );
  }
  if(!invitation && quoteId==="nouveau"){
    const accepted=invitationsAwaitingQuote(result.dashboard.invitations);
    const ar = locale === "ar", consultations = `/${locale}/sous-traitant/consultations${space.selectedQuery}`;
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quotes" record title={w.quoteCreateTitle} lead={accepted.length ? (ar ? "اختاروا الطلب المراد تسعيره. يرتبط كل عرض بطلب قبلتموه." : "Choisissez la demande à chiffrer. Chaque devis répond à une demande que vous avez acceptée.") : undefined}>
        <main className="client-page client-stack">
          {accepted.length === 0 ? (
            <WorkspaceEmpty Icon={FileText} title={ar ? "لا عرض للإعداد" : "Aucun devis à préparer"} detail={ar ? "لا طلب مقبول ينتظر عرضا. اقبلوا طلبا أولا، ثم أعدوا عرضكم." : "Aucune demande acceptée n’attend de devis. Acceptez d’abord une demande, puis préparez votre devis."}><Link className="client-cta" href={consultations}>{ar ? "عرض الطلبات" : "Voir les demandes"}</Link></WorkspaceEmpty>
          ) : (
            <ul className="ws-cards">
              {accepted.map((item) => (
                <li key={item.id}>
                  <h2>{headline(item.description).title || (ar ? "طلب مقبول" : "Demande acceptée")}</h2>
                  <dl className="ws-lines">
                    <div><dt>{ar ? "الرد قبل" : "Répondre avant le"}</dt><dd><bdi>{formatDateTimeCasablanca(item.deadline, locale as Locale)}</bdi></dd></div>
                    <div><dt>{ar ? "العرض" : "Devis"}</dt><dd>{item.quote ? quoteStatusLabel(item.quote.status, locale as Locale) : (ar ? "غير مبدوء" : "Pas encore commencé")}</dd></div>
                  </dl>
                  <Link className="client-cta" href={`/${locale}/sous-traitant/devis/${item.quote?.id ?? item.id}${space.selectedQuery}`}>{ar ? "إعداد هذا العرض" : "Préparer ce devis"}</Link>
                </li>
              ))}
            </ul>
          )}
        </main>
      </ProviderAppShell>
    );
  }
  if(invitation && invitation.status!=="ACCEPTED"){
    redirect(`/${locale}/sous-traitant/consultations/${invitation.id}${space.selectedQuery}`);
  }
  const m = getProviderQuoteMessages(locale as Locale);
  const prefills = result.status === "success" && invitation?.quote?.currentVersionId
    ? await loadQuotePrefills(result.dashboard.organizationId, [{ invitationId: invitation.id, versionId: invitation.quote.currentVersionId }], locale as Locale)
    : {};
  if(prefills===null)return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason="QUERY_FAILED"/>;
  const panel = result.status === "success" && invitation
    ? <QuotePanel dashboard={{ ...result.dashboard, invitations: [invitation] }} locale={locale as Locale} m={m} identities={quoteIdentities([invitation.id])} prefills={prefills} />
    : null;
  const revisions = result.status === "success" && invitation?.quote ? await loadProviderQuoteHistory(result.dashboard.organizationId, invitation.quote.id) : [];
  const revisionSnapshots:Record<string,import("@/modules/provider/screens/devis/prefill").QuotePrefill>={};
  if(revisions===null)return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason="QUERY_FAILED"/>;
  for(let offset=0;offset<revisions.length;offset+=25){const batch=await loadQuotePrefills(result.dashboard.organizationId,revisions.slice(offset,offset+25).map(item=>({invitationId:item.id,versionId:item.id})),locale as Locale);if(batch===null)return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason="QUERY_FAILED"/>;Object.assign(revisionSnapshots,batch);}
  const history=revisions?.map(item=>{const snapshot=revisionSnapshots[item.id];return {...item,...(snapshot === undefined ? {} : {snapshot})};})??null;
  if (!invitation) notFound();
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quotes" record title={headline(invitation.description).title || w.quoteCreateTitle} lead={invitation.quote ? w.quoteReviseTitle : w.quoteCreateTitle}>
      <QuoteEditorWorkbench locale={locale as Locale} query={space.selectedQuery} invitation={invitation} quotePanel={panel} history={history} showHistory={mode === "revise"} />
    </ProviderAppShell>
  );
}

export async function ProviderQuotePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; quoteId: string }>;
  searchParams: Search;
}) {
  const [{ locale, quoteId }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"quotes",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const w = workbenchCopy(locale as Locale);
  const result = await loadQuoteEntry(space.selectedOrganizationId ?? undefined,quoteId);
  redirectIfUnauth(locale, result.status === "error" ? result.reason : undefined, query.organizationId);
  if (result.status === "error") return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason={result.reason} />;
  const invitation = result.status === "success" ? findInvitation(result.dashboard, quoteId) : null;
  if (!invitation) {
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quotes" record title={locale === "ar" ? "عنصر غير متاح" : "Élément indisponible"}>
        <ProviderOutOfScope locale={locale as Locale} query={space.selectedQuery} />
      </ProviderAppShell>
    );
  }
  const m = getProviderQuoteMessages(locale as Locale);
  const prefills = result.status === "success" && invitation?.quote?.currentVersionId
    ? await loadQuotePrefills(result.dashboard.organizationId, [{ invitationId: invitation.id, versionId: invitation.quote.currentVersionId }], locale as Locale)
    : {};
  if(prefills===null)return <ProviderReadFailure locale={locale as Locale} space={space} active="quotes" reason="QUERY_FAILED"/>;
  const identities = invitation ? quoteIdentities([invitation.id]) : {};
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quotes" record title={headline(invitation.description).title || w.quotePreviewTitle} lead={w.quotePreviewTitle}>
      <QuotePreviewWorkbench
        locale={locale as Locale}
        query={space.selectedQuery}
        quoteId={quoteId}
        invitation={invitation}
        prefill={invitation ? prefills[invitation.id] : undefined}
        organizationName={result.status === "success" ? result.dashboard.organizationName : space.organizationName ?? ""}
        submitPanel={result.status === "success" && invitation && result.dashboard.canManage && prefills[invitation.id]?.lines.length
          ? <QuoteSubmitForm item={invitation} locale={locale as Locale} m={m} identity={identities[invitation.id]!} identityReview={result.status==="success"?result.dashboard.identityReview:undefined} organizationId={space.selectedOrganizationId??undefined} />
          : null}
      />
    </ProviderAppShell>
  );
}

export async function ProviderMissionDeliveryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; missionId: string }>;
  searchParams: Search;
}) {
  const [{ locale, missionId }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"missions",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const w = workbenchCopy(locale as Locale);
  const result = await loadProviderMissions(locale as Locale, space.selectedOrganizationId ?? query.organizationId, missionId);
  redirectIfUnauth(locale, result.status === "error" ? result.reason : undefined, query.organizationId);
  if (result.status === "error") return <ProviderReadFailure locale={locale as Locale} space={space} active="missions" reason={result.reason} />;
  const mission = result.status === "success" ? result.dashboard.missions.find((item) => item.id === missionId) ?? null : null;
  if (!mission) {
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="missions" record title={locale === "ar" ? "عنصر غير متاح" : "Élément indisponible"}>
        <ProviderOutOfScope locale={locale as Locale} query={space.selectedQuery} />
      </ProviderAppShell>
    );
  }
  const messages = getProviderMissionMessages(locale as Locale);
  // Client and amount come from the signed contract; without it the page stays usable.
  const contracts = mission.contractId ? await loadProviderContracts(result.dashboard.organizationId, mission.contractId) : null;
  const contract = contracts?.status === "success" ? contracts.value.contracts.find((item) => item.id === mission.contractId) ?? null : null;
  const card = contract ? buildContractCard(contract, []) : null;
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="missions" record title={headline(missionDisplayTitle(mission, locale as Locale)).title} lead={w.missionDeliveryLead}>
      <MissionDeliveryWorkbench
        locale={locale as Locale}
        query={space.selectedQuery}
        mission={mission}
        client={card?.client ?? null}
        amount={mission.contract ? formatExactMinor(mission.contract.priceMinor, mission.contract.currency, locale as Locale) : null}
        missionsPanel={result.status === "success" && mission ? <MissionsPanel dashboard={{ ...result.dashboard, missions: [mission] }} locale={locale as Locale} messages={messages} /> : null}
      />
    </ProviderAppShell>
  );
}

export async function ProviderInvoiceSettlementPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; invoiceId: string }>;
  searchParams: Search;
}) {
  const [{ locale, invoiceId }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"billing",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const result = await loadProviderBilling(space.selectedOrganizationId ?? undefined, invoiceId);
  redirectIfUnauth(locale, result.status === "error" ? result.reason : undefined, query.organizationId);
  if (result.status === "error") return <ProviderReadFailure locale={locale as Locale} space={space} active="billing" reason={result.reason} />;
  const invoice = result.status === "success" ? result.dashboard.invoices.find((item) => item.id === invoiceId || item.number === invoiceId) ?? null : null;
  if (!invoice) {
    return (
      <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" record title={locale === "ar" ? "عنصر غير متاح" : "Élément indisponible"}>
        <ProviderOutOfScope locale={locale as Locale} query={space.selectedQuery} />
      </ProviderAppShell>
    );
  }
  const m = getBillingMessages(locale as Locale);
  const missions = result.status === "success" ? await loadBillingMissionOptions(result.dashboard.organizationId, locale as Locale) : [];
  const dossier = result.status === "success" ? await loadProviderInvoiceDossier(result.dashboard.organizationId,invoice.id) : null;
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="billing" record title={`${locale === "ar" ? "الفاتورة" : "Facture"} ${invoice.number}`} lead={locale === "ar" ? "عمولة ماتريسيا على مهامكم." : "La commission de Matricia sur vos missions."}>
      <InvoiceSettlementWorkbench
        locale={locale as Locale}
        query={space.selectedQuery}
        invoice={invoice}
        dossier={dossier}
        missionNames={Object.fromEntries(missions.map((mission) => [mission.id, mission.title]))}
        paymentForm={invoice.outstandingMinor === "0" ? null : <MatriciaPaymentForm dashboard={result.dashboard} invoiceId={invoice.id} locale={locale as Locale} m={m} keyValue={randomUUID()} />}
      />
    </ProviderAppShell>
  );
}

export async function ProviderMessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; threadId?: string }>;
  searchParams: Search;
}) {
  const [{ locale, threadId }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"messages",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const m = getMessagingMessages(locale as Locale);
  if (threadId && !recordId.test(threadId)) notFound();
  const cursor = parseMessageCursor(query);
  if (!cursor.valid) notFound();
  const requestedThread = threadId;
  const page = Math.min(100000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const search = (query.q ?? "").trim().slice(0, 120);
  if(!requestedThread&&query.rfq&&recordId.test(query.rfq)&&space.selectedOrganizationId){
    const existing=await findProviderObjectThread(query.rfq,space.selectedOrganizationId);
    if(existing.status==="error")return <ProviderReadFailure locale={locale as Locale} space={space} active="messages" reason={existing.reason}/>;
    if(existing.value){const retained=new URLSearchParams({organizationId:space.selectedOrganizationId,...(search?{q:search}:{}),...(page>1?{page:String(page)}:{})});redirect(`/${locale}/sous-traitant/messages/${existing.value}?${retained}`);}
  }
  const repository = await createInternalMessagingRepository();
  const loaded = await loadProviderInbox(repository, { organizationId:space.selectedOrganizationId, threadId:requestedThread, search, page, cursor:cursor.cursor });
  const { inbox, options, history } = loaded;
  redirectIfUnauth(locale, [inbox, options, history].some(result => result?.status === "error" && result.reason === "UNAUTHENTICATED") ? "UNAUTHENTICATED" : undefined, query.organizationId);
  const rawOptions = options.status === "success" ? options.value.options : [];
  const titles = await loadRequestTitles(rawOptions.map((option) => option.rfqId));
  const threadOptions = rawOptions.map((option) => ({ ...option, ...(titles[option.rfqId] ? { title: titles[option.rfqId]! } : {}) }));
  const threads = inbox.status === "success" ? inbox.value.inbox : [];
  const matched = query.rfq && recordId.test(query.rfq) ? threads.find((thread) => thread.object_id === query.rfq) : undefined;
  const retained = new URLSearchParams({ ...(space.selectedOrganizationId ? {organizationId:space.selectedOrganizationId} : {}), ...(search ? {q:search} : {}), ...(page > 1 ? {page:String(page)} : {}) });
  const selectedQuery = retained.size ? `?${retained}` : "";
  if (!requestedThread && matched) redirect(`/${locale}/sous-traitant/messages/${matched.id}${selectedQuery}`);
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="messages" title={m.title} lead={locale === "ar" ? "محادثاتكم مع العملاء حول الطلبات والعقود." : "Vos échanges avec les clients sur les demandes et les contrats."}>
      <ProviderInboxBoard
        locale={locale as Locale}
        query={selectedQuery}
        organizationId={space.selectedOrganizationId}
        search={search}
        page={page}
        total={inbox.status === "success" ? inbox.value.total : undefined}
        pageSize={inbox.status === "success" ? inbox.value.pageSize : undefined}
        threads={threads}
        inboxError={inbox.status === "error" ? inbox.reason : undefined}
        conversation={history?.status === "success" ? history.value : null}
        conversationError={history?.status === "error" ? history.reason : undefined}
        history={history?.status === "success" ? history.value : undefined}
        options={threadOptions}
        optionsError={options.status === "error"}
        preferredRfqId={query.rfq && recordId.test(query.rfq) ? query.rfq : undefined}
      />
    </ProviderAppShell>
  );
}

export async function ProviderNestedPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Search;
}) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !slug?.length) notFound();
  const nested = resolveProviderNestedView(slug);
  if (!nested) notFound();
  if (nested.kind === "consultations" && nested.itemId) {
    if (nested.view === "documents" || nested.view === "echanges") {
      const spaceForNested = await spaceOrRedirect(locale, query.organizationId);
      if (nested.view === "documents") redirect(`/${locale}/sous-traitant/consultations/${nested.itemId}${spaceForNested.selectedQuery}#consult-docs`);
      redirect(`/${locale}/sous-traitant/messages${spaceForNested.selectedQuery}${spaceForNested.selectedQuery.includes("?") ? "&" : "?"}rfq=${encodeURIComponent(nested.itemId)}`);
    }
    return ProviderConsultationDetailPage({ params: Promise.resolve({ locale, consultationId: nested.itemId }), searchParams });
  }
  if (nested.kind === "devis" && nested.view === "apercu" && nested.itemId) {
    return ProviderQuotePreviewPage({ params: Promise.resolve({ locale, quoteId: nested.itemId }), searchParams });
  }
  if (nested.kind === "devis" && (nested.create || nested.itemId)) {
    return ProviderQuoteWorkbenchPage({
      params: Promise.resolve({ locale, quoteId: nested.itemId ?? "nouveau" }),
      searchParams,
      mode: nested.view === "revision" ? "revise" : "create",
    });
  }
  if (nested.kind === "missions" && nested.itemId) {
    if (nested.view === "jalons" || nested.view === "livraison") {
      const spaceForMission = await spaceOrRedirect(locale, query.organizationId);
      redirect(`/${locale}/sous-traitant/missions/${nested.itemId}${spaceForMission.selectedQuery}#${nested.view}`);
    }
    return ProviderMissionDeliveryPage({ params: Promise.resolve({ locale, missionId: nested.itemId }), searchParams });
  }
  if (nested.kind === "facturation" && nested.itemId) {
    return ProviderInvoiceSettlementPage({ params: Promise.resolve({ locale, invoiceId: nested.itemId }), searchParams });
  }
  if (nested.kind === "messages") {
    return ProviderMessagesPage({ params: Promise.resolve({ locale, ...(nested.itemId ? {threadId: nested.itemId} : {}) }), searchParams });
  }
  if (nested.kind === "company") {
    return ProviderCompanyPage({ params: Promise.resolve({ locale }), searchParams });
  }
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale,space,nested.active,query.organizationId);
  if(contextBoundary)return contextBoundary;
  if (nested.kind === "documents") redirect(`/${locale}/sous-traitant/documents${space.selectedQuery}`);
  const destination = providerFallbackPath(slug);
  if (destination === slug.join("/")) notFound();
  redirect(`/${locale}/sous-traitant/${destination}${space.selectedQuery}`);
}

export async function ProviderCompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Search;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const space = await spaceOrRedirect(locale, query.organizationId);
  const contextBoundary=providerContextBoundary(locale as Locale,space,"company",query.organizationId);
  if(contextBoundary)return contextBoundary;
  const w = workbenchCopy(locale as Locale);
  const [security, sessions, roles, legal] = await Promise.all([getAccountSecurity(), listMySessions(), loadProviderTeam(space.selectedOrganizationId), loadProviderLegalSummary(space.selectedOrganizationId)]);
  const roleMessages = getRoleMessages(locale as Locale);
  const dateLabel = (value: string | null) => {
    if (!value) return "—";
    const date = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value) ? `${value}Z` : value);
    return Number.isNaN(date.getTime()) ? "—" : casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(date);
  };
  return (
    <ProviderAppShell locale={locale as Locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="company" title={w.companyTitle} lead={w.companyLead}>
      <CompanySecurityWorkbench
        locale={locale as Locale}
        query={space.selectedQuery}
        organizationName={space.organizationName}
        legal={legal.status === "success" ? legal : null}
        mfaEnabled={security.status === "success" ? security.factors.some((factor) => factor.status === "verified") : null}
        sessionsUnavailable={sessions.status !== "success"}
        membersUnavailable={roles.status !== "success"}
        securityUnavailable={security.status !== "success"}
        sessions={sessions.status === "success" ? sessions.sessions.map((session) => ({
          id: session.id,
          label: session.userAgent && /Mobile|Android|iPhone|iPad/i.test(session.userAgent)
            ? (locale === "ar" ? "جهاز جوّال" : "Appareil mobile")
            : (locale === "ar" ? "جهاز مكتبي" : "Appareil de bureau"),
          lastSeen: dateLabel(session.lastSeenAt),
          isCurrent: session.isCurrent,
        })) : []}
        members={roles.status === "success" ? roles.members.map((member) => ({
          id: member.id,
          name: member.isCurrentUser ? (locale === "ar" ? "أنتم" : "Vous") : roleMessages.anotherMember,
          role: member.roles.length ? member.roles.map(role => roleMessages.roles[role as keyof typeof roleMessages.roles] ?? (locale === "ar" ? "صلاحية خاصة" : "Habilitation particulière")).join(" · ") : roleMessages.noRole,
        })) : []}
      />
    </ProviderAppShell>
  );
}
