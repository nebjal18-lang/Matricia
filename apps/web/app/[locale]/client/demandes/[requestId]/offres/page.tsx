import {loadQuoteRevisionsInProgress} from "@/modules/client/data/rfq/publication-state";
import {QuoteRevisionNotice} from "@/modules/client/screens/demandes/quote-revision-notice";
import {SelectedQuoteContract}from"@/modules/client/screens/missions/selected-quote-contract";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { ComparisonPanel } from "@/modules/client/screens/demandes/comparison-panel";
import { canApplyDemoOffer } from "@/modules/client/data/rfq/quote-detail-demo";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { uuidSchema } from "@/modules/client/data/rfq/model";
import { loadComparisonOfferFacts } from "@/modules/client/data/rfq/comparison-facts";
import { loadContractMissions } from "@/modules/shared/lib/contracts-missions/repository";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { RequestsBoard } from "@/modules/client/screens/spaces/boards";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function CompareOffersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; requestId: string }>;
  searchParams: Promise<{ rfq?: string; organizationId?: string;identityQuote?:string;identityPage?:string }>;
}) {
  const [{ locale, requestId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !uuidSchema.safeParse(requestId).success) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/demandes/${requestId}/offres` }));
  const messages = getClientRfqMessages(locale);
  const c = spaceCopy(locale);
  const repository = await createServerClientRfqRepository();
  const detail = await repository.detail(requestId);
  if (detail.status === "error" && detail.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/demandes/${requestId}/offres` }));
  if(detail.status==="error")return<ClientAppShell locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="requests" title={c.comparePageTitle}><p role="alert">{detail.reason==="FORBIDDEN"?(locale==="fr"?"Votre rôle ne permet pas de consulter ces offres.":"دوركم لا يسمح بعرض هذه العروض."):(locale==="fr"?"Les offres sont momentanément indisponibles. Réessayez.":"العروض غير متاحة مؤقتاً. حاولوا مجدداً.")}</p><Link href={`/${locale}/client/demandes/${requestId}/offres${space.selectedQuery}`}>{locale==="fr"?"Réessayer":"إعادة المحاولة"}</Link></ClientAppShell>;
  if (!detail.value) notFound();

  if(detail.value.organizationId!==space.selectedOrganizationId){if(query.organizationId)notFound();redirect(`/${locale}/client/demandes/${requestId}/offres?${new URLSearchParams({organizationId:detail.value.organizationId,...(query.rfq?{rfq:query.rfq}:{})})}`);}
  const rfqId = query.rfq ?? detail.value.rfqId;
  if (query.rfq && detail.value.rfqId && query.rfq !== detail.value.rfqId) notFound();
  if (!query.rfq && detail.value.rfqId) {
    const extra = space.selectedOrganizationId ? `&organizationId=${space.selectedOrganizationId}` : "";
    redirect(`/${locale}/client/demandes/${requestId}/offres?rfq=${detail.value.rfqId}${extra}`);
  }
  if (!rfqId || !uuidSchema.safeParse(rfqId).success) {
    return (
      <ClientAppShell languagePath={`/${locale}/client/demandes/${requestId}/offres?${new URLSearchParams({organizationId:space.selectedOrganizationId,...(query.rfq?{rfq:query.rfq}:{})})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="requests" title={c.comparePageTitle} lead={c.comparePageLead} kicker={c.kicker}>
        <RequestsBoard locale={locale} query={space.selectedQuery} compareHref={`/${locale}/client/demandes/${requestId}${space.selectedQuery}`} rows={[]} organizationName={space.organizationName} />
      </ClientAppShell>
    );
  }

  const publication=await loadQuoteRevisionsInProgress(rfqId);
  const publicationRevisions=publication.status==="error"?[]:publication.revisions;
  const publicationWarning=publication.status==="error"?(
    <p role="status" className="client-card">
      {locale==="ar"
        ?"تعذر التحقق الكامل من حالة نشر بعض العروض. تُعرض المقارنة المتاحة؛ أعيدوا المحاولة إذا بدا العرض ناقصاً."
        :"Impossible de vérifier complètement l’état de publication de certains devis. La comparaison disponible s’affiche ; réessayez si une offre semble incomplète."}
      {" "}
      <Link href={`/${locale}/client/demandes/${requestId}/offres${space.selectedQuery}`}>{locale==="ar"?"إعادة المحاولة":"Réessayer"}</Link>
      <span className="mt-2 block font-mono text-xs" dir="ltr">{locale === "ar" ? "مرجع PUBLICATION_STATE" : "Réf. PUBLICATION_STATE"}</span>
    </p>
  ):null;
  const revisionNotice=<QuoteRevisionNotice locale={locale} requestId={requestId} query={space.selectedQuery} revisions={publicationRevisions}/>;
  const comparison = await repository.comparison(rfqId);
  if (comparison.status === "error" && comparison.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/demandes/${requestId}/offres` }));
  if (comparison.status === "error") {
    return (
      <ClientAppShell languagePath={`/${locale}/client/demandes/${requestId}/offres?${new URLSearchParams({organizationId:space.selectedOrganizationId,...(query.rfq?{rfq:query.rfq}:{})})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="requests" title={c.comparePageTitle} lead={c.comparePageLead} kicker={c.kicker}>
        <main className="client-page">{revisionNotice}<p role="alert" className="client-card">{locale === "ar" ? "تعذر تحميل المقارنة." : "Impossible de charger la comparaison."}</p></main>
      </ClientAppShell>
    );
  }
  const facts = comparison.value
    ? await loadComparisonOfferFacts(comparison.value.rows.map((row) => row.quoteVersionId), locale)
    : new Map();
  const offerFacts = Object.fromEntries(facts);
  const contracts = await loadContractMissions(locale, space.selectedOrganizationId);
  const comparedVersions = new Set(comparison.value?.rows.map((row) => row.quoteVersionId) ?? []);
  const retainedQuoteVersionIds = contracts.status === "success"
    ? contracts.dashboard.contracts.map((contract) => contract.selectedQuoteVersionId).filter((versionId) => comparedVersions.has(versionId))
    : [];

  return (
    <ClientAppShell languagePath={`/${locale}/client/demandes/${requestId}/offres?${new URLSearchParams({organizationId:space.selectedOrganizationId,...(query.rfq?{rfq:query.rfq}:{})})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="requests" title={c.comparePageTitle} lead={c.comparePageLead} kicker={c.kicker}>
      <main className="client-page">
        {publicationWarning}
        {revisionNotice}
        <ComparisonPanel
          revisingQuoteIds={publicationRevisions.map(row=>row.quoteId)}
          locale={locale}
          requestId={requestId}
          rfqId={rfqId}
          messages={messages}
          canManage={detail.value.canManage}
          initialComparison={comparison.value}
          nowIso={new Date().toISOString()}
          compareKey={randomUUID()}
          selectKeys={Array.from({ length: 100 }, () => randomUUID())}
          selectedQuery={space.selectedQuery}
          requestTitle={detail.value.description}
          requestHref={`/${locale}/client/demandes/${requestId}${space.selectedQuery}`}
          demoOffers={canApplyDemoOffer(space.organizationName)}
          offerFacts={offerFacts}
          retainedQuoteVersionIds={retainedQuoteVersionIds}
          assistanceHref={`/${locale}/client/diagnostics/assistance${space.selectedQuery}`}
        />
        {["PROVIDER_SELECTED","CONTRACT_PENDING","CONTRACTED"].includes(detail.value.status)?<SelectedQuoteContract navigationQuery={query} locale={locale} organizationId={space.selectedOrganizationId} requestId={requestId}/>:null}
      </main>
    </ClientAppShell>
  );
}
