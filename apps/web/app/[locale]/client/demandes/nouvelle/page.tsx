import { randomUUID } from "node:crypto";
import { loadBenefitRequestContext } from "@/modules/client/screens/demandes/benefit-context";
import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert,ListOrdered,PencilLine } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { loadClientPortfolio } from "@/modules/client/data/portfolio/server-repository";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { loadNeedRequestContext } from "@/modules/client/screens/demandes/need-context";
import { loadOpportunityRequestContext } from "@/modules/client/screens/demandes/opportunity-context";
import { RequestForm } from "@/modules/client/screens/demandes/request-form";
import { expiredDocuments } from "@/modules/client/data/documents/expiry";
import { loadClientDocumentVault } from "@/modules/client/data/documents/server-repository";
import { newRequestBlockReason } from "@/modules/client/screens/abonnement/entitlement";
import { loadSubscriptionDashboard } from "@/modules/shared/lib/subscriptions/repository";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";

function nouvelleQuery(query: { benefitRedemptionId?: string; opportunityId?: string; intakeId?: string; serviceCode?: string; organizationId?: string }): string {
  const params = new URLSearchParams();
  if (query.benefitRedemptionId) params.set("benefitRedemptionId", query.benefitRedemptionId);
  if (query.opportunityId) params.set("opportunityId", query.opportunityId);
  if (query.intakeId) params.set("intakeId", query.intakeId);
  if (query.serviceCode) params.set("serviceCode", query.serviceCode);
  if (query.organizationId) params.set("organizationId", query.organizationId);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export default async function NewRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ benefitRedemptionId?: string; opportunityId?: string; intakeId?: string; serviceCode?: string; organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  const nextPath = `/${locale}/client/demandes/nouvelle${nouvelleQuery(query)}`;
  if (space.status === "unauthenticated") {
    redirect(connexionHref(locale, { next: nextPath }));
  }
  const result = await (await createServerClientRfqRepository()).list();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") {
    redirect(connexionHref(locale, { next: nextPath }));
  }
  const messages = getClientRfqMessages(locale);
  const c = spaceCopy(locale);
  const benefit = query.benefitRedemptionId && !query.opportunityId && !query.intakeId ? await loadBenefitRequestContext(query.benefitRedemptionId, space.selectedOrganizationId) : null;
  if (benefit?.existing_request_id) redirect(`/${locale}/client/demandes/${benefit.existing_request_id}?organizationId=${benefit.organization_id}`);
  const opportunity = !query.benefitRedemptionId && query.opportunityId ? await loadOpportunityRequestContext(query.opportunityId, space.selectedOrganizationId) : null;
  if (opportunity && opportunity.organizationId !== space.selectedOrganizationId) {
    if (query.organizationId) notFound();
    redirect(`/${locale}/client/demandes/nouvelle?${new URLSearchParams({ opportunityId: opportunity.opportunityId, organizationId: opportunity.organizationId })}`);
  }
  if (opportunity?.existingRequestId) redirect(`/${locale}/client/demandes/${opportunity.existingRequestId}?organizationId=${opportunity.organizationId}`);
  const need = !opportunity && !benefit && query.intakeId ? await loadNeedRequestContext(query.intakeId, query.serviceCode) : null;
  if (need && need.organizationId !== space.selectedOrganizationId) {
    if (query.organizationId && query.organizationId !== need.organizationId) notFound();
    const params = new URLSearchParams({ intakeId: need.intakeId, organizationId: need.organizationId });
    if (need.serviceCode) params.set("serviceCode", need.serviceCode);
    redirect(`/${locale}/client/demandes/nouvelle?${params}`);
  }
  if (need?.existingRequestId) redirect(`/${locale}/client/demandes/${need.existingRequestId}?organizationId=${need.organizationId}`);
  const organizationId = benefit?.organization_id ?? opportunity?.organizationId ?? need?.organizationId;
  const organization = organizationId && result.status === "success" ? result.value.organizations.find((item) => item.id === organizationId) : null;
  const formContext =
    benefit && organization
      ? {
          source: "benefit" as const,
          redemptionId: benefit.redemption_id,
          rowVersion: benefit.row_version,
          idempotencyKey: randomUUID(),
          organizationId: benefit.organization_id,
          organizationName: organization.name,
          serviceName: locale === "ar" ? benefit.service_name_ar : benefit.service_name_fr,
          title: locale === "ar" ? benefit.benefit_name_ar : benefit.benefit_name_fr,
          description: "",
        }
      : opportunity && organization
        ? {
            source: "opportunity" as const,
            opportunityId: opportunity.opportunityId,
            organizationId: opportunity.organizationId,
            organizationName: organization.name,
            serviceName: locale === "ar" ? opportunity.serviceNameAr : opportunity.serviceNameFr,
            title: locale === "ar" ? opportunity.titleAr : opportunity.titleFr,
            description: locale === "ar" ? opportunity.descriptionAr : opportunity.descriptionFr,
            siteId: opportunity.siteId,
          }
        : need && organization
          ? {
              source: "need" as const,
              intakeId: need.intakeId,
              serviceCode: need.serviceCode,
              organizationId: need.organizationId,
              organizationName: organization.name,
              serviceName: locale === "ar" ? need.serviceNameAr : need.serviceNameFr,
              title: locale === "ar" ? need.titleAr : need.titleFr,
              description: need.description,
              regionCode: need.regionCode,
            }
          : null;
  const portfolio = formContext ? await loadClientPortfolio(formContext.organizationId) : null;
  const sites = portfolio?.status === "success" ? portfolio.value.sites.map((site) => ({ id: site.id, nameFr: site.nameFr, nameAr: site.nameAr })) : [];
  const entitlementOrgId = formContext?.organizationId ?? space.selectedOrganizationId;
  const subscription = entitlementOrgId ? await loadSubscriptionDashboard(entitlementOrgId) : { status: "error" as const, reason: "UNAVAILABLE" as const };
  const vault = entitlementOrgId ? await loadClientDocumentVault(entitlementOrgId) : { status: "error" as const, reason: "UNAVAILABLE" as const };
  const block = newRequestBlockReason({
    subscriptionStatus: subscription.status === "success" ? (subscription.dashboard.subscription?.status ?? null) : null,
    expiredDocumentCount: vault.status === "success" ? (vault.value.expiredDocumentCount ?? expiredDocuments(vault.value.documents).length) : 0,
  });
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="requests"
      title={c.newRequestTitle}
      lead={c.newRequestLead}
      kicker={c.kicker}
      actions={
        <Link href={`/${locale}/client/demandes${space.selectedQuery}`} className="client-ghost-link">
          {c.backToRequests}
        </Link>
      }
    >
      <main className="client-page">
        {block ? (
          <div className="client-stack">
            <section className="client-card" role="alert" aria-labelledby="request-block-title">
              <WorkspaceHeading id="request-block-title" Icon={CircleAlert} tone="coral" title={locale === "ar" ? "خطوة واحدة قبل طلبكم" : "Une étape avant votre demande"} detail={block === "document" ? messages.expiredDocumentBlock : messages.trialExpiredBlock}>
              <Link href={`/${locale}/client/${block === "document" ? "documents" : "abonnement"}${space.selectedQuery}`} className="client-cta">
                {block === "document" ? c.addDoc : messages.reactivateGold}
              </Link>
              <Link href={`/${locale}/client/demandes${space.selectedQuery}`} className="client-ghost-link">
                {c.backToRequests}
              </Link>
            </WorkspaceHeading>
            </section>
            <section className="client-card" aria-labelledby="request-next-title">
              <WorkspaceHeading id="request-next-title" Icon={ListOrdered} title={locale === "ar" ? "ما سيحدث بعد ذلك" : "Ce qui se passe ensuite"} />
              <ol className="ws-steps">
                {(locale === "ar" ? [["صفوا احتياجكم", "بضع جمل تكفي."], ["نبحث عن المقاولين", "مؤسسات متحقق منها وملائمة للاحتياج."], ["تقارنون العروض", "السعر والآجال والضمانات."], ["تقررون", "لا شيء ملزم قبل توقيعكم."]] : [["Vous décrivez le besoin", "Quelques phrases suffisent."], ["Nous cherchons les sous-traitants", "Des entreprises vérifiées, adaptées au besoin."], ["Vous comparez les devis", "Prix, délais et garanties côte à côte."], ["Vous décidez", "Rien ne vous engage avant votre signature."]]).map(([title, detail]) => <li key={title}><strong>{title}</strong><small>{detail}</small></li>)}
              </ol>
            </section>
          </div>
        ) : formContext ? (
          <RequestForm locale={locale} context={formContext} messages={messages} sites={sites} />
        ) : result.status === "error" ? (
          <p role="alert" className="client-card">
            {messages.loadError}
          </p>
        ) : (
          <WorkspaceEmpty Icon={PencilLine} title={locale === "ar" ? "لنبدأ باحتياجكم" : "Commençons par votre besoin"} detail={query.benefitRedemptionId || query.opportunityId || query.intakeId ? messages.contextError : messages.contextRequired}>
              <Link href={`/${locale}/besoin${space.selectedQuery}`} className="client-cta">
                {messages.describeNeed}
              </Link>
              <Link href={`/${locale}/client/diagnostics${space.selectedQuery}`} className="client-ghost-link">
                {messages.openAnalysis}
              </Link>
            </WorkspaceEmpty>
        )}
      </main>
    </ClientAppShell>
  );
}
