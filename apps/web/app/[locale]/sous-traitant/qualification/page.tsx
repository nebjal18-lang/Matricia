import { FolderCheck,ListChecks,MapPin } from "lucide-react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderSectionAdvice } from "@/modules/provider/screens/home/section-advice";
import { randomUUID } from "node:crypto";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { WorkScopeForm } from "@/modules/provider/screens/qualification/work-scope-form";
import { InterventionForm } from "@/modules/provider/screens/qualification/intervention-form";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertTitle } from "@/modules/shared/ui/alert";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { loadProviderDashboard } from "@/modules/provider/data/qualification/repository";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { computeProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";
import { loadProviderQualificationQuestionnaire,questionnaireProgressCounts } from "@/modules/provider/data/qualification/questionnaire";
import { getProviderMessages } from "@/modules/provider/screens/qualification/messages";
import { QualificationForms } from "@/modules/provider/screens/qualification/qualification-forms";
import { QualificationOverview } from "@/modules/provider/screens/qualification/qualification-overview";
import { RegionsForm } from "@/modules/provider/screens/qualification/regions-form";
import { ProviderQuestionnairePanel } from "@/modules/provider/screens/questionnaires/provider-questionnaire-panel";
import { loadProviderRegions } from "@/modules/provider/data/qualification/regions-repository";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

const ACTIVE_MISSION_DONE = new Set(["COMPLETED", "CANCELLED", "CLOSED"]);

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Mon dossier", ar: "ملفي" });
}

export default async function ProviderQualificationPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; session?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/qualification` }));
  const messages = getProviderMessages(locale);
  const contextState = providerContextReadState(space, query.organizationId);
  const result = contextState ? { status: "error" as const, reason: "NO_PROVIDER_ORGANIZATION" as const } : await loadProviderDashboard(space.selectedOrganizationId ?? undefined);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/qualification` }));
  const organizationId = result.status === "success" ? result.dashboard.organizationId : null;
  const [regions, questionnaire, missions] = organizationId
    ? await Promise.all([loadProviderRegions(organizationId), loadProviderQualificationQuestionnaire(organizationId, query.session, locale), loadProviderMissions(locale, organizationId)])
    : [[], null, null];
  const c = providerCopy(locale);
  const progress =
    result.status === "success"
      ? computeProviderQualificationProgress({
          profileExists: result.dashboard.profile !== null,
          identity: result.dashboard.identityProgress,
          overallStatus: result.dashboard.profile?.overallStatus ?? null,
          serviceCount: result.dashboard.services.length,
          regionCount: result.dashboard.regionCodes?.length ?? null,
          documentCount: result.dashboard.documents.length,
          requiredDocumentsComplete: result.dashboard.requiredDocumentsComplete,
          capacityDeclared: result.dashboard.services.length > 0 && result.dashboard.services.every((service) => service.capacityStatus !== "NOT_DECLARED"),
          questionnaire: questionnaire?.status === "success" ? questionnaireProgressCounts(questionnaire.dashboard) : null,
          partnerContractStatus: result.dashboard.profile?.partnerContractStatus ?? null,
          activeMissions: missions?.status === "success" ? missions.dashboard.missions.filter((mission) => !ACTIVE_MISSION_DONE.has(mission.status)).length : 0,
        })
      : null;
  const questionnaireDone = questionnaire?.status === "success" && questionnaire.dashboard.sessions.length > 0 && questionnaire.dashboard.sessions.every((session) => session.status !== "DRAFT" && session.status !== "IN_PROGRESS");
  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="qualify"
      title={c.qualTitle}
      lead={c.qualLead}
      languagePath={`/${locale}/sous-traitant/qualification${space.selectedQuery}`}
    >
      <ProviderSectionAdvice section="qualification" locale={locale} organizationId={space.selectedOrganizationId ?? null} query={space.selectedQuery} />
      <main className="client-page client-stack provider-qualify">
        {result.status === "error" ? (
          <ProviderReadState
            locale={locale}
            organizations={space.organizations}
            state={contextState ?? (result.reason === "NO_PROVIDER_ORGANIZATION" ? "forbidden" : "unavailable")}
            retryHref={`/${locale}/sous-traitant/qualification${space.selectedQuery}`}
            unavailableMessage={messages.loadError}
            reason={space.readError ?? result.reason}
          />
        ) : (
          <>
            {progress ? <QualificationOverview locale={locale} query={space.selectedQuery} progress={progress} identityReviewPending={result.dashboard.identityReview?.verified === false} /> : null}
            <WorkspaceDisclosure id="questionnaire" Icon={ListChecks} title={locale === "ar" ? "استبيان التأهيل" : "Questionnaire de qualification"} detail={questionnaireDone ? (locale === "ar" ? "تم إرسال أجوبتكم. افتحوا القسم لمراجعتها." : "Vos réponses sont envoyées. Ouvrez pour les relire.") : locale === "ar" ? "أجيبوا ثم أرسلوا للتحقق." : "Répondez, puis envoyez pour vérification."} open={!questionnaireDone || Boolean(query.session)}>
              {questionnaire?.status === "success" ? (
                <ProviderQuestionnairePanel
                  locale={locale}
                  dashboard={questionnaire.dashboard}
                  canEdit={questionnaire.canEdit}
                  identities={{
                    start: { idempotencyKey: randomUUID(), correlationId: randomUUID() },
                    submit: { idempotencyKey: randomUUID(), correlationId: randomUUID() },
                    answers: Object.fromEntries(
                      (questionnaire.dashboard.selected?.sections ?? []).flatMap((section) =>
                        section.questions.map((question) => [question.id, { idempotencyKey: randomUUID(), correlationId: randomUUID() }]),
                      ),
                    ),
                  }}
                />
              ) : (
                <ProviderReadState
                  locale={locale}
                  state={questionnaire?.reason === "FORBIDDEN" ? "forbidden" : "unavailable"}
                  retryHref={`/${locale}/sous-traitant/qualification${space.selectedQuery}#questionnaire`}
                />
              )}
            </WorkspaceDisclosure>
            <WorkspaceDisclosure id="qualification" Icon={FolderCheck} tone="peach" title={c.opsQual} detail={locale === "ar" ? "الشركة والخدمات والقدرة والوثائق." : "Entreprise, services, capacité et documents."} open={progress?.folderState === "incomplete" || progress?.folderState === "information_required"}>
              {result.dashboard.profile && result.dashboard.canManage !== false ? (
                <InterventionForm
                  organizationId={result.dashboard.organizationId}
                  current={result.dashboard.interventionModes ?? []}
                  version={result.dashboard.interventionModeVersion ?? 0}
                  locale={locale}
                  idempotencyKey={randomUUID()}
                />
              ) : null}
              {result.dashboard.profile ? <WorkScopeForm dashboard={result.dashboard} locale={locale} idempotencyKey={randomUUID()} /> : null}
              <QualificationForms
                dashboard={result.dashboard}
                locale={locale}
                messages={messages}
                keys={{ profile: randomUUID(), service: randomUUID(), capacity: randomUUID(), document: randomUUID() }}
              />
            </WorkspaceDisclosure>
            {regions === null ? (
              <Alert variant="destructive">
                <AlertTitle>{messages.regionsLoadError}</AlertTitle>
              </Alert>
            ) : result.dashboard.profile && result.dashboard.canManage !== false ? (
              <WorkspaceDisclosure id="regions" Icon={MapPin} tone="coral" title={locale === "ar" ? "مناطق التدخل" : "Régions d’intervention"} detail={locale === "ar" ? `${regions.length} مناطق مختارة. تصلكم الطلبات منها فقط.` : `${regions.length} région${regions.length > 1 ? "s" : ""} choisie${regions.length > 1 ? "s" : ""}. Vous ne recevez que les demandes de ces régions.`} open={regions.length === 0}>
                <RegionsForm organizationId={result.dashboard.organizationId} locale={locale} messages={messages} current={regions} idempotencyKey={randomUUID()} />
              </WorkspaceDisclosure>
            ) : null}
          </>
        )}
      </main>
    </ProviderAppShell>
  );
}
