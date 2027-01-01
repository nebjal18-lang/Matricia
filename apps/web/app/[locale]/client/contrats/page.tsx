import { SignaturePreparationLink } from "@/modules/shared/ui/signer-preparation/link";
import { SelectedQuoteIdentity } from "@/modules/client/screens/missions/selected-quote-identity";
import { SignatureReadinessNotice } from "@/modules/shared/ui/signature-readiness-notice";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { Archive,FileCheck2,FileSignature,PenLine,FolderOpen } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading,WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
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
import { SignContractForm,SubmitContractForm } from "@/modules/client/screens/missions/contract-actions";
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
  searchParams: Promise<{ organizationId?: string; identityQuote?: string; identityPage?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/contrats` }));
  const c = clientDashboardCopy[locale];
  const spaceC = spaceCopy(locale);
  const messages = getMissionMessages(locale);
  const [result, amendments] = await Promise.all([loadContractMissions(locale, space.selectedOrganizationId), loadClientAmendments(space.selectedOrganizationId)]);
  const contractAccessIssue =
    result.status === "error" && (result.reason === "NO_CLIENT_ORGANIZATION" || result.reason === "ORGANIZATION_SELECTION_REQUIRED" || result.reason === "FORBIDDEN_ORGANIZATION");
  const contracts = result.status === "success" ? result.dashboard.contracts : [];
  const sourceAvailable = await loadContractSourceAvailability(contracts.flatMap((contract) => [contract.versionId, ...contract.history.map((version) => version.id)]));
  const missionsByContract = result.status === "success" ? Object.fromEntries(result.dashboard.missions.map((mission) => [mission.contractId, mission.id])) : {};
  const ar = locale === "ar";
  const toSign = contracts.filter((item) => item.status === "PENDING_SIGNATURE").length;
  return (
    <ClientAppShell
      languagePath={`/${locale}/client/contrats${space.selectedQuery}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="contracts"
      title={c.contractsTitle}
      lead={c.contractsLead}
      kicker={spaceC.kicker}
    >
      <main className="client-page client-stack">
        {contracts.length ? (
          <WorkspaceFigures title={c.contractsTitle} items={[
            { id: "active", label: ar ? "عقود سارية" : "Contrats en cours", value: <bdi>{contracts.filter((item) => item.status === "ACTIVE" || item.status === "SIGNED").length}</bdi>, tone: "mint", Icon: FileCheck2 },
            { id: "sign", label: ar ? "للتوقيع" : "À signer", value: <bdi>{toSign}</bdi>, tone: toSign ? "coral" : "mint", Icon: PenLine },
            { id: "done", label: ar ? "عقود منتهية" : "Contrats terminés", value: <bdi>{contracts.filter((item) => item.status === "COMPLETED").length}</bdi>, tone: "violet", Icon: Archive },
          ]} />
        ) : null}
        {result.status === "error" ? (
          <Alert>
            <AlertTitle>{contractAccessIssue ? messages.noOrg : messages.loadError}</AlertTitle>
            <AlertDescription>
              {contractAccessIssue ? messages.noOrg : messages.loadError}
              {result.status === "error" && !contractAccessIssue ? (
                <span className="mt-2 block font-mono text-xs" dir="ltr">
                  {locale === "ar" ? `مرجع ${result.reason}` : `Réf. ${result.reason}`}
                </span>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : contracts.length === 0 ? (
          <WorkspaceEmpty Icon={FileSignature} title={c.contractsEmpty} detail={ar ? "يُنشأ العقد بعد اختياركم لعرض." : "Un contrat est préparé dès que vous choisissez un devis."}>
            <Link href={`/${locale}/client/demandes${space.selectedQuery}`} className="client-cta">{ar ? "طلباتي وعروضي" : "Mes demandes et devis"}</Link>
          </WorkspaceEmpty>
        ) : (
          <ul className="client-stack">
            {contracts.map((contract) => {
              const missionId = missionsByContract[contract.id];
              const card = toContractCard(contract, result.status === "success" ? result.dashboard.missions.find((mission) => mission.contractId === contract.id) : undefined, locale);
              return (
                <li key={contract.id} id={`contrat-${contract.id}`} className="client-card">
                  <WorkspaceHeading id={`contract-${contract.id}`} Icon={FileSignature} tone={contract.status === "ACTIVE" ? "mint" : contract.status === "PENDING_SIGNATURE" ? "coral" : "violet"} title={card.title} detail={card.nextStep}>
                    <span className="client-status-chip" data-tone={contractTone(contract.status)}>{workflowStatusLabel(contract.status, locale)}</span>
                  </WorkspaceHeading>
                  <dl className="ws-lines">
                    {card.providerName ? <div><dt>{ar ? "مقدم الخدمة" : "Prestataire"}</dt><dd>{card.providerName}</dd></div> : null}
                    <div><dt>{ar ? "المبلغ" : "Montant"}</dt><dd><bdi dir="ltr">{formatExactMoney(contract.priceMinor, contract.currency, locale)}</bdi></dd></div>
                    {card.nextDue ? <div><dt>{ar ? "الاستحقاق القادم" : "Prochaine échéance"}</dt><dd>{card.nextDue.title} — {serializedDateLabel(card.nextDue.dueAt, undefined, locale)}</dd></div> : null}
                  </dl>
                  {result.status === "success" && contract.status === "DRAFT" ? (
                    <>
                      <Link href={`/${locale}/signatures/contrat/${contract.id}`} className="client-cta">
                        {locale === "ar" ? "إعداد التوقيع" : "Préparer la signature"}
                      </Link>
                      <SubmitContractForm contract={contract} locale={locale} messages={messages} />
                    </>
                  ) : null}
                  {result.status === "success" && contract.status === "PENDING_SIGNATURE" ? (
                    <SignContractForm contract={contract} organizationId={result.dashboard.organizationId} locale={locale} messages={messages} />
                  ) : null}
                  <div className="ws-actions">
                    {contract.status !== "DRAFT" && contract.status !== "PENDING_SIGNATURE" ? (
                      <Link href={missionId ? `/${locale}/client/missions/${missionId}${space.selectedQuery}` : `/${locale}/client/missions${space.selectedQuery}`} className="client-cta">
                      {missionId ? c.contractsOpenMission : messages.missions}
                    </Link>
                    ) : null}
                    <Link
                    href={`/${locale}/client/contrats/${contract.id}/conditions?organizationId=${result.status === "success" ? result.dashboard.organizationId : ""}`}
                    className="client-ghost-link"
                  >
                    {locale === "ar" ? "الشروط والالتزامات" : "Conditions et obligations"}
                  </Link>
                  </div>
                  <details className="ws-more">
                    <summary>{locale === "fr" ? "Détails du contrat" : "تفاصيل العقد"}</summary>
                    <div className="space-y-4">
                      <ContractSnapshot contract={contract} locale={locale} messages={messages} sourceAvailable={sourceAvailable} />
                      {result.status === "success" && ["DRAFT", "PENDING_SIGNATURE"].includes(contract.status) ? (
                        <SelectedQuoteIdentity
                          navigationQuery={query}
                          locale={locale}
                          organizationId={result.dashboard.organizationId}
                          quoteVersionId={contract.selectedQuoteVersionId}
                          contract={{ id: contract.id, versionId: contract.versionId, contentHash: contract.contentHash, status: contract.status }}
                        />
                      ) : null}
                      {contract.status !== "DRAFT" && contract.status !== "PENDING_SIGNATURE" ? (
                        <SignatureReadinessNotice locale={locale} {...(contract.signatureReadiness === undefined ? {} : { readiness: contract.signatureReadiness })} />
                      ) : null}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
        {result.status === "success" ? (
          <WorkspaceDisclosure className="client-ops" Icon={FolderOpen} tone="violet" title={spaceC.opsMissions} detail={locale === "ar" ? "العقد والمراحل والملاحق، مع إجراءاتها." : "Le contrat, les étapes et les avenants, avec leurs actions."}>
            <div className="space-y-6">
              <MissionPanel d={result.dashboard} locale={locale} m={messages} />
              {amendments.status === "error" ? (
                <p role="alert">
                  {locale === "fr"
                    ? "Les avenants sont momentanément indisponibles ou nécessitent une nouvelle vérification de vos droits. Les autres données restent consultables."
                    : "ملاحق العقود غير متاحة مؤقتاً أو تتطلب التحقق مجدداً من الصلاحيات. ما تزال البيانات الأخرى متاحة."}
                </p>
              ) : null}
              {amendments.status === "success" && amendments.value.organizationId === result.dashboard.organizationId ? (
                <AmendmentPanel
                  d={amendments.value}
                  locale={locale}
                  keys={Object.fromEntries(
                    amendments.value.items.flatMap((item) => [
                      [`submit:${item.id}`, randomUUID()],
                      [`sign:${item.id}`, randomUUID()],
                    ]),
                  )}
                />
              ) : null}
            </div>
          </WorkspaceDisclosure>
        ) : null}
        <SignaturePreparationLink locale={locale} />
      </main>
    </ClientAppShell>
  );
}
