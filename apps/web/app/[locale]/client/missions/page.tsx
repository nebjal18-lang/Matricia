import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { FolderOpen } from "lucide-react";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert, AlertDescription, AlertTitle } from "@/modules/shared/ui/alert";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { buildMissionsView } from "@/modules/client/data/spaces/missions-view";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { expiredDocuments } from "@/modules/client/data/documents/expiry";
import { loadClientDocumentVault } from "@/modules/client/data/documents/server-repository";
import { loadClientAmendments } from "@/modules/shared/lib/contracts-missions/amendments";
import { loadContractMissions } from "@/modules/shared/lib/contracts-missions/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { AmendmentPanel } from "@/modules/client/screens/missions/amendment-panel";
import { getMissionMessages } from "@/modules/client/screens/missions/messages";
import { MilestoneDecisions } from "@/modules/client/screens/missions/milestone-decisions";
import { MissionPanel } from "@/modules/client/screens/missions/mission-panel";
import { MissionsBoard, SpaceActions } from "@/modules/client/screens/spaces/boards";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";

export default async function ClientMissionsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; projet?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/missions` }));
  const messages = getMissionMessages(locale);
  const c = spaceCopy(locale);
  const [result, amendments, vault] = await Promise.all([loadContractMissions(locale, space.selectedOrganizationId), loadClientAmendments(space.selectedOrganizationId), loadClientDocumentVault(space.selectedOrganizationId)]);
  const expired = vault.status === "success" ? expiredDocuments(vault.value.documents) : [];
  const missionAccessIssue = result.status === "error" && (result.reason === "NO_CLIENT_ORGANIZATION" || result.reason === "ORGANIZATION_SELECTION_REQUIRED" || result.reason === "FORBIDDEN_ORGANIZATION");
  return (
    <ClientAppShell locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="missions" title={c.misTitle} lead={c.misLead} kicker={c.kicker} actions={<SpaceActions href={`/${locale}/client/demandes${space.selectedQuery}`} label={c.openFolder} />}>
      {expired.length > 0 ? (
        <Alert>
          <AlertTitle>{messages.expiredDocumentTitle}</AlertTitle>
          <AlertDescription>{messages.expiredDocumentLead}</AlertDescription>
        </Alert>
      ) : null}
      {result.status === "error" ? null : <MissionsBoard locale={locale} query={space.selectedQuery} organizationName={space.organizationName} view={result.status === "success" ? buildMissionsView({
        missions: result.dashboard.missions,
        amendments: amendments.status === "success" ? amendments.value.items : [],
        locale,
        query: space.selectedQuery,
        selectedId: query.projet,
      }) : undefined} />}
      <WorkspaceDisclosure className="client-ops" open={result.status === "error"} Icon={FolderOpen} tone="violet" title={c.opsMissions} detail={locale === "ar" ? "العقد والمراحل والملاحق، مع إجراءاتها." : "Le contrat, les étapes et les avenants, avec leurs actions."}>
        {result.status === "error" ? (
          <Alert>
            <AlertTitle>{missionAccessIssue ? messages.noOrg : messages.loadError}</AlertTitle>
            <AlertDescription>
              {missionAccessIssue
                ? messages.noOrg
                : locale === "fr"
                  ? "La lecture des contrats ou missions a échoué. Réessayez ou conservez la référence support ci-dessous."
                  : "تعذر قراءة العقود أو المهام. أعيدوا المحاولة أو احتفظوا بمرجع الدعم أدناه."}
              {result.status === "error" && !missionAccessIssue ? (
                <span className="mt-2 block font-mono text-xs" dir="ltr">{locale === "ar" ? `مرجع ${result.reason}` : `Réf. ${result.reason}`}</span>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-6">
            <MissionPanel d={result.dashboard} locale={locale} m={messages} />
            <MilestoneDecisions dashboard={result.dashboard} locale={locale} messages={messages} />
            {amendments.status==="error"?<p role="alert">{locale==="fr"?"Les avenants sont momentanément indisponibles ou nécessitent une nouvelle vérification de vos droits. Les autres données restent consultables.":"ملاحق العقود غير متاحة مؤقتاً أو تتطلب التحقق مجدداً من الصلاحيات. ما تزال البيانات الأخرى متاحة."}</p>:null}
              {amendments.status === "success" && amendments.value.organizationId === result.dashboard.organizationId ? (
              <div id="avenants"><AmendmentPanel d={amendments.value} locale={locale} keys={Object.fromEntries(amendments.value.items.flatMap((item) => [[`submit:${item.id}`, randomUUID()], [`sign:${item.id}`, randomUUID()]]))} /></div>
            ) : null}
          </div>
        )}
      </WorkspaceDisclosure>
    </ClientAppShell>
  );
}
