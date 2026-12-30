import { SignaturePreparationLink } from "@/modules/shared/ui/signer-preparation/link";
import{SelectedQuoteIdentity}from"@/modules/client/screens/missions/selected-quote-identity";
import{SignatureReadinessNotice}from"@/modules/shared/ui/signature-readiness-notice";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert, AlertDescription, AlertTitle } from "@/modules/shared/ui/alert";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { loadClientAmendments } from "@/modules/shared/lib/contracts-missions/amendments";
import { formatExactMoney } from "@/modules/shared/lib/contracts-missions/model";
import { loadContractMissions } from "@/modules/shared/lib/contracts-missions/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AmendmentPanel } from "@/modules/client/screens/missions/amendment-panel";
import { ContractSnapshot } from "@/modules/client/screens/missions/contract-snapshot";
import { loadContractSourceAvailability } from "@/modules/shared/lib/signature-documents/availability";
import { SignContractForm, SubmitContractForm } from "@/modules/client/screens/missions/contract-actions";
import { getMissionMessages } from "@/modules/client/screens/missions/messages";
import { MissionPanel } from "@/modules/client/screens/missions/mission-panel";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { toContractCard } from "@/modules/client/data/contracts/card-model";
import { serializedDateLabel } from "@/modules/client/screens/missions/serialized-date";

function contractTone(status: string) {
  if (status === "ACTIVE" || status === "SIGNED" || status === "COMPLETED") return "mint";
  if (status === "PENDING_SIGNATURE" || status === "DISPUTED" || status === "SUSPENDED") return "peach";
  return status === "DRAFT" ? "violet" : "sky";
}

export default async function ClientContractsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string;identityQuote?:string;identityPage?:string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/contrats` }));
  const c = clientDashboardCopy[locale];
  const spaceC = spaceCopy(locale);
  const messages = getMissionMessages(locale);
  const [result, amendments] = await Promise.all([
    loadContractMissions(locale, space.selectedOrganizationId),
    loadClientAmendments(space.selectedOrganizationId),
  ]);
  const contractAccessIssue = result.status === "error" && (result.reason === "NO_CLIENT_ORGANIZATION" || result.reason === "ORGANIZATION_SELECTION_REQUIRED" || result.reason === "FORBIDDEN_ORGANIZATION");
  const contracts = result.status === "success" ? result.dashboard.contracts : [];
  const sourceAvailable = await loadContractSourceAvailability(contracts.flatMap((contract) => [contract.versionId, ...contract.history.map((version) => version.id)]));
  const missionsByContract = result.status === "success"
    ? Object.fromEntries(result.dashboard.missions.map((mission) => [mission.contractId, mission.id]))
    : {};
  return (
    <ClientAppShell
      languagePath={`/${locale}/client/contrats${space.selectedQuery}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations}
      active="contracts"
      title={c.contractsTitle}
      lead={c.contractsLead}
      kicker={spaceC.kicker}
    >
      <main className="client-page space-y-5">
        <SignaturePreparationLink locale={locale}/>
        {result.status === "error" ? (
          <Alert>
            <AlertTitle>{contractAccessIssue ? messages.noOrg : messages.loadError}</AlertTitle>
            <AlertDescription>
              {contractAccessIssue
                ? messages.noOrg
                : messages.loadError}
              {result.status === "error" && !contractAccessIssue ? (
                <span className="mt-2 block font-mono text-xs" dir="ltr">{locale === "ar" ? `مرجع ${result.reason}` : `Réf. ${result.reason}`}</span>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : contracts.length === 0 ? (
          <p>{c.contractsEmpty}</p>
        ) : (
          <ul className="space-y-4">
            {contracts.map((contract) => {
              const missionId = missionsByContract[contract.id];
              const card = toContractCard(contract, result.status === "success" ? result.dashboard.missions.find((mission) => mission.contractId === contract.id) : undefined, locale);
              return (
                <li key={contract.id} id={`contrat-${contract.id}`} className="client-card space-y-4 p-5">
                  <header className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">{card.title}</h2>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                        <span className="client-status-chip" data-tone={contractTone(contract.status)}>{workflowStatusLabel(contract.status, locale)}</span>
                        {card.providerName ? <span>{locale === "fr" ? "Prestataire : " : "مقدم الخدمة: "}<strong>{card.providerName}</strong></span> : null}
                      </p>
                      {card.nextDue ? <p className="mt-1 text-sm">{locale === "fr" ? "Prochaine échéance : " : "الاستحقاق القادم: "}{card.nextDue.title} — {serializedDateLabel(card.nextDue.dueAt, undefined, locale)}</p> : null}
                      <p className="mt-1 text-sm text-muted-foreground">{card.nextStep}</p>
                    </div>
                    <p className="font-semibold" dir="ltr">{formatExactMoney(contract.priceMinor, contract.currency, locale)}</p>
                  </header>
                  {result.status === "success" && contract.status === "DRAFT" ? (
                    <><Link href={`/${locale}/signatures/contrat/${contract.id}`} className="client-cta">{locale === "ar" ? "إعداد التوقيع" : "Préparer la signature"}</Link><SubmitContractForm contract={contract} locale={locale} messages={messages} /></>
                  ) : null}
                  {result.status === "success" && contract.status === "PENDING_SIGNATURE" ? (
                    <SignContractForm contract={contract} organizationId={result.dashboard.organizationId} locale={locale} messages={messages} />
                  ) : null}
                  {contract.status !== "DRAFT" && contract.status !== "PENDING_SIGNATURE" ? (
                    <Link href={missionId ? `/${locale}/client/missions/${missionId}${space.selectedQuery}` : `/${locale}/client/missions${space.selectedQuery}`} className="client-cta">
                      {missionId ? c.contractsOpenMission : messages.missions}
                    </Link>
                  ) : null}
                  <Link href={`/${locale}/client/contrats/${contract.id}/conditions?organizationId=${result.status === "success" ? result.dashboard.organizationId : ""}`} className="client-ghost-link">{locale === "ar" ? "الشروط والالتزامات" : "Conditions et obligations"}</Link>
                  <details className="client-ops">
                    <summary>{locale === "fr" ? "Détails du contrat" : "تفاصيل العقد"}</summary>
                    <div className="space-y-4">
                      <ContractSnapshot contract={contract} locale={locale} messages={messages} sourceAvailable={sourceAvailable} />
                      {result.status === "success" && ["DRAFT", "PENDING_SIGNATURE"].includes(contract.status) ? <SelectedQuoteIdentity navigationQuery={query} locale={locale} organizationId={result.dashboard.organizationId} quoteVersionId={contract.selectedQuoteVersionId} contract={{ id: contract.id, versionId: contract.versionId, contentHash: contract.contentHash, status: contract.status }} /> : null}
                      {contract.status !== "DRAFT" && contract.status !== "PENDING_SIGNATURE" ? <SignatureReadinessNotice locale={locale} {...(contract.signatureReadiness === undefined ? {} : { readiness: contract.signatureReadiness })} /> : null}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        {result.status === "success" ? (
          <details className="client-ops">
            <summary>{spaceC.opsMissions}</summary>
            <div className="space-y-6">
              <MissionPanel d={result.dashboard} locale={locale} m={messages} />
              {amendments.status==="error"?<p role="alert">{locale==="fr"?"Les avenants sont momentanément indisponibles ou nécessitent une nouvelle vérification de vos droits. Les autres données restent consultables.":"ملاحق العقود غير متاحة مؤقتاً أو تتطلب التحقق مجدداً من الصلاحيات. ما تزال البيانات الأخرى متاحة."}</p>:null}
              {amendments.status === "success" && amendments.value.organizationId === result.dashboard.organizationId ? (
                <AmendmentPanel
                  d={amendments.value}
                  locale={locale}
                  keys={Object.fromEntries(amendments.value.items.flatMap((item) => [[`submit:${item.id}`, randomUUID()], [`sign:${item.id}`, randomUUID()]]))}
                />
              ) : null}
            </div>
          </details>
        ) : null}
      </main>
    </ClientAppShell>
  );
}
