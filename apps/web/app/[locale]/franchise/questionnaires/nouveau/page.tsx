import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { FranchiseAccessState } from "@/modules/franchise/ui/franchise-access-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { loadFranchiseWizardDrafts } from "@/modules/franchise/data/wizard/repository";
import { FranchiseQuestionnaireConstructor } from "@/modules/franchise/screens/library/constructors";
import { requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { QuestionnaireWizard } from "@/modules/franchise/screens/wizard/questionnaire-wizard";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("questionnaires/nouveau");

/**
 * New questionnaire: the guided assistant by default; `?mode=expert` keeps the full
 * expert form for users who already know the catalogue fields.
 */
export default async function FranchiseNewQuestionnairePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?: string; mode?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/questionnaires/nouveau`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId: query.franchiseId, catalog: { kind: "QUESTIONNAIRE" } });
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const returnPath = `/${locale}/franchise/questionnaires/nouveau${space.selectedQuery}`;
  const expert = query.mode === "expert";
  const separator = space.selectedQuery ? "&" : "?";
  const drafts = result.status === "success" && !expert ? await loadFranchiseWizardDrafts(result.workspace.mandate.franchiseId) : null;
  const draft = drafts?.status === "success" ? drafts.drafts.find((item) => item.kind === "QUESTIONNAIRE") ?? null : null;
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="questionnaires" title={c.questionnaireConstructorTitle} lead={c.questionnaireConstructorLead} kicker={c.scope} mandateName={result.status === "success" ? result.workspace.mandate.libraryName : null}>
      {result.status === "error" ? (
        <FranchiseAccessState locale={locale} reason={result.reason} returnPath={returnPath} />
      ) : expert ? (
        <>
          <p className="client-access-note"><Link href={returnPath} className="underline">{ar ? "العودة إلى المساعد الموجَّه" : "Revenir à l'assistant guidé"}</Link></p>
          <FranchiseQuestionnaireConstructor locale={locale} query={space.selectedQuery} workspace={result.workspace} selectedId={null} createMode commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} organizationId={space.selectedOrganizationId} />
        </>
      ) : (
        <main className="client-page">
          {drafts?.status === "error" ? <p className="client-access-note" role="status">{ar ? "تعذّر تحميل مسودتكم المحفوظة؛ يمكنكم البدء من جديد." : "Votre brouillon enregistré n'a pas pu être chargé ; vous pouvez recommencer."}</p> : null}
          {draft ? <p className="client-access-note" role="status">{ar ? "استأنفتم مسودتكم من حيث توقفتم." : "Vous reprenez votre brouillon là où vous l'aviez laissé."}</p> : null}
          <QuestionnaireWizard
            locale={locale}
            query={space.selectedQuery}
            franchiseId={result.workspace.mandate.franchiseId}
            libraryId={result.workspace.mandate.libraryId}
            catalogReleaseId={result.workspace.mandate.currentReleaseId}
            idempotencyKey={randomUUID()}
            draft={draft ? { id: draft.id, stepIndex: draft.stepIndex, payload: draft.payload, rowVersion: draft.rowVersion } : null}
          />
          <p className="franchise-dash-note"><Link href={`${returnPath}${separator}mode=expert`} className="underline">{ar ? "الوضع المتقدم: النموذج الكامل" : "Mode expert : formulaire complet"}</Link></p>
        </main>
      )}
    </FranchiseAppShell>
  );
}
