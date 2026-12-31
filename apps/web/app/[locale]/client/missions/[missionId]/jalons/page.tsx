import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { FolderOpen } from "lucide-react";
import { randomUUID } from "node:crypto";
import { toContractCard } from "@/modules/client/data/contracts/card-model";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { loadClientAmendments } from "@/modules/shared/lib/contracts-missions/amendments";
import { loadContractMissions } from "@/modules/shared/lib/contracts-missions/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AmendmentPanel } from "@/modules/client/screens/missions/amendment-panel";
import { getMissionMessages } from "@/modules/client/screens/missions/messages";
import { MilestoneDecisions } from "@/modules/client/screens/missions/milestone-decisions";
import { MissionPanel } from "@/modules/client/screens/missions/mission-panel";
import { JalonsBoard } from "@/modules/client/screens/spaces/milestones-board";
import { loadMissionFeedbackFacts } from "@/modules/client/screens/missions/feedback-facts";
import { MissionFeedbackPanel } from "@/modules/client/screens/missions/mission-feedback";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";

export default async function ClientMissionJalonsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; missionId: string }>;
  searchParams: Promise<{ organizationId?: string; jalonId?: string }>;
}) {
  const [{ locale, missionId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !missionId) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/missions/${missionId}/jalons` }));
  const messages = getMissionMessages(locale);
  const c = spaceCopy(locale);
  const [result, amendments] = await Promise.all([loadContractMissions(locale, space.selectedOrganizationId), loadClientAmendments(space.selectedOrganizationId)]);
  const dashboard = result.status === "success" ? { ...result.dashboard, missions: result.dashboard.missions.filter((item) => item.id === missionId) } : null;
  const mission = dashboard?.missions[0] ?? null;
  const feedbackFacts = mission?.status === "COMPLETED" ? await loadMissionFeedbackFacts(mission.id) : null;
  const languageParams = new URLSearchParams(space.selectedQuery.startsWith("?") ? space.selectedQuery.slice(1) : space.selectedQuery);
  if (query.jalonId) languageParams.set("jalonId", query.jalonId);

  const missionContract = mission && dashboard ? dashboard.contracts.find((item) => item.id === mission.contractId) : undefined;
  const missionTitle = missionContract && mission ? toContractCard(missionContract, mission, locale).title : null;
  return (
    <ClientAppShell
      languagePath={`/${locale}/client/missions/${missionId}/jalons?${languageParams}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="missions"
      title={c.jalonsTitle}
      lead={missionTitle ?? c.jalonsLead}
      kicker={c.kicker}
    >
      <JalonsBoard
        locale={locale}
        query={space.selectedQuery}
        mission={mission}
        messages={messages}
        {...(query.jalonId === undefined ? {} : { selectedJalonId: query.jalonId })}
        assistanceHref={`/${locale}/client/diagnostics/assistance${space.selectedQuery}`}
      >
        {result.status === "error" ? (
          <Alert>
            <AlertTitle>{messages.noOrg}</AlertTitle>
            <AlertDescription>
              {result.reason === "FORBIDDEN_ORGANIZATION"
                ? messages.forbidden
                : result.reason === "NO_CLIENT_ORGANIZATION" || result.reason === "ORGANIZATION_SELECTION_REQUIRED"
                  ? messages.noOrg
                  : messages.failed}
            </AlertDescription>
          </Alert>
        ) : dashboard && dashboard.missions.length === 0 ? (
          <p role="status">{messages.empty}</p>
        ) : dashboard ? (
          <WorkspaceDisclosure className="client-ops" Icon={FolderOpen} tone="violet" title={c.opsMissions} detail={locale === "ar" ? "العقد والمراحل والملاحق، مع إجراءاتها." : "Le contrat, les étapes et les avenants, avec leurs actions."}>
            <div className="space-y-6">
              <MissionPanel d={dashboard} locale={locale} m={messages} />
              <MilestoneDecisions dashboard={dashboard} locale={locale} messages={messages} />
              {amendments.status === "error" ? (
                <p role="alert">
                  {locale === "fr"
                    ? "Les avenants sont momentanément indisponibles ou nécessitent une nouvelle vérification de vos droits. Les autres données restent consultables."
                    : "ملاحق العقود غير متاحة مؤقتاً أو تتطلب التحقق مجدداً من الصلاحيات. ما تزال البيانات الأخرى متاحة."}
                </p>
              ) : null}
              {amendments.status === "success" && amendments.value.organizationId === dashboard.organizationId ? (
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
      </JalonsBoard>
      {mission ? <MissionFeedbackPanel locale={locale} missionId={mission.id} missionStatus={mission.status} facts={feedbackFacts} /> : null}
    </ClientAppShell>
  );
}
