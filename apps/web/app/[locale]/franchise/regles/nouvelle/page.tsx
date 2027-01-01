import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { loadFranchiseWizardDrafts } from "@/modules/franchise/data/wizard/repository";
import { RuleWizard } from "@/modules/franchise/screens/wizard/rule-wizard";
import { FranchiseAccessState } from "@/modules/franchise/ui/franchise-access-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { FranchiseRuleConstructor } from "@/modules/franchise/screens/library/constructors";
import { requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("regles/nouvelle");

export default async function FranchiseNewRulePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?:string; mode?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/regles/nouvelle`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId:query.franchiseId,catalog:{kind:"RULE"} });
  const c = libraryCopy(locale);
  const returnPath = `/${locale}/franchise/regles/nouvelle${space.selectedQuery}`;
  const ar = locale === "ar";
  const expert = query.mode === "expert";
  const separator = space.selectedQuery ? "&" : "?";
  const drafts = result.status === "success" && !expert ? await loadFranchiseWizardDrafts(result.workspace.mandate.franchiseId) : null;
  const draft = drafts?.status === "success" ? drafts.drafts.find((item) => item.kind === "RULE") ?? null : null;
  // Only Yes/No questions are offered: the assistant writes « answer = Yes/No » conditions.
  const questions = result.status === "success" ? (result.workspace.questionVersionBank ?? []).filter((item) => item.answerType === "YES_NO" && ["DRAFT", "APPROVED", "PUBLISHED"].includes(item.status)).map((item) => ({ value: item.id, label: ar ? item.labelAr : item.labelFr })) : [];
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="rules" title={c.ruleConstructorTitle} lead={c.ruleConstructorLead} kicker={c.scope} mandateName={result.status === "success" ? result.workspace.mandate.libraryName : null}>
      {result.status === "error" ? (
        <FranchiseAccessState locale={locale} reason={result.reason} returnPath={returnPath} />
      ) : expert ? (
        <>
          <p className="client-access-note"><Link href={returnPath} className="underline">{ar ? "العودة إلى المساعد الموجَّه" : "Revenir à l'assistant guidé"}</Link></p>
          <FranchiseRuleConstructor locale={locale} query={space.selectedQuery} workspace={result.workspace} selectedId={null} createMode commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} organizationId={space.selectedOrganizationId} />
        </>
      ) : questions.length === 0 ? (
        <main className="client-page">
          <div className="franchise-empty" role="status">
            <p>{ar ? "لا يوجد بعد سؤال نعم/لا في مكتبتكم: القاعدة تحتاج إلى سؤال تنطلق منه." : "Aucune question Oui/Non dans votre bibliothèque : une règle a besoin d'une question qui la déclenche."}</p>
            <Link href={`/${locale}/franchise/questions${space.selectedQuery}`} className="underline">{ar ? "إضافة سؤال" : "Ajouter une question"}</Link>
            <Link href={`${returnPath}${separator}mode=expert`} className="underline">{ar ? "الوضع المتقدم: النموذج الكامل" : "Mode expert : formulaire complet"}</Link>
          </div>
        </main>
      ) : (
        <main className="client-page">
          {drafts?.status === "error" ? <p className="client-access-note" role="status">{ar ? "تعذّر تحميل مسودتكم المحفوظة؛ يمكنكم البدء من جديد." : "Votre brouillon enregistré n'a pas pu être chargé ; vous pouvez recommencer."}</p> : null}
          {draft ? <p className="client-access-note" role="status">{ar ? "استأنفتم مسودتكم من حيث توقفتم." : "Vous reprenez votre brouillon là où vous l'aviez laissé."}</p> : null}
          <RuleWizard locale={locale} query={space.selectedQuery} franchiseId={result.workspace.mandate.franchiseId} libraryId={result.workspace.mandate.libraryId} questions={questions} idempotencyKey={randomUUID()} draft={draft ? { id: draft.id, stepIndex: draft.stepIndex, payload: draft.payload, rowVersion: draft.rowVersion } : null} />
          <p className="franchise-dash-note"><Link href={`${returnPath}${separator}mode=expert`} className="underline">{ar ? "الوضع المتقدم: النموذج الكامل" : "Mode expert : formulaire complet"}</Link></p>
        </main>
      )}
    </FranchiseAppShell>
  );
}
